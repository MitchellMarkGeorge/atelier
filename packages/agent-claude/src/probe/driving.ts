import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";
import type { HookCallback, HookJSONOutput, Options } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@atelier/protocol";

import { z } from "zod";

import { until } from "./harness.ts";
import type { Asked, Context, Finding, Probe } from "./harness.ts";

function count(events: AgentEvent[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const event of events) counts[event.type] = (counts[event.type] ?? 0) + 1;
  return counts;
}

function field(message: unknown, name: string): unknown {
  return z.record(z.string(), z.unknown()).safeParse(message).data?.[name];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** The id Claude Code gave the last message of a kind in a turn. */
function lastUuid(messages: unknown[], type: string): string | undefined {
  const uuids = messages
    .filter((message) => field(message, "type") === type)
    .map((message) => field(message, "uuid"))
    .filter((uuid): uuid is string => typeof uuid === "string");
  return uuids.at(-1);
}

/** Runs with every permission skipped, which is the hardest case for a hook to get ahead of. */
const SKIP_PERMISSIONS: Partial<Options> = {
  permissionMode: "bypassPermissions",
  allowDangerouslySkipPermissions: true,
};

type Decision = "allow" | "deny" | "ask" | "defer";

/** A hook before every tool call that answers the same way each time and counts its calls. */
function hook(decide: (tool: string) => Decision | "crash"): {
  calls: Array<{ tool: string; input: unknown }>;
  callback: HookCallback;
} {
  const calls: Array<{ tool: string; input: unknown }> = [];
  return {
    calls,
    callback: (input): Promise<HookJSONOutput> => {
      if (input.hook_event_name !== "PreToolUse") return Promise.resolve({});
      calls.push({ tool: input.tool_name, input: input.tool_input });
      const decision = decide(input.tool_name);
      if (decision === "crash") throw new Error("The hook crashed on purpose.");
      return Promise.resolve({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: decision,
          permissionDecisionReason: `Atelier answered ${decision}.`,
        },
      });
    },
  };
}

/** Asks for one harmless command and says whether it ran, by the file it leaves. */
async function touch(
  context: Context,
  name: string,
  options: Partial<Options>,
  permission?: (
    asked: Asked,
  ) => Promise<{ behavior: "allow" } | { behavior: "deny"; message: string }>,
): Promise<{
  ran: boolean;
  asked: Asked[];
  folder: string;
  sessionId: string | undefined;
  messages: unknown[];
  result: unknown;
}> {
  const folder = await context.repository(name);
  const live = context.open({
    folder,
    options,
    ...(permission === undefined ? {} : { permission }),
  });
  const turn = await live.turn("Run exactly this with Bash and nothing else: touch marker.txt");
  const sessionId = live.sessionId();
  await live.close();
  return {
    ran: existsSync(join(folder, "marker.txt")),
    asked: live.asked,
    folder,
    sessionId,
    messages: turn.messages,
    result: turn.messages.at(-1),
  };
}

const events: Probe = {
  id: "driving.events",
  group: "driving",
  question:
    "Start in a folder, send a prompt, print normalised events, including reasoning summaries.",
  async run(context) {
    const folder = await context.repository("events");
    // A small budget for thinking, so there is a summary to see. Left to itself a small model often skips it.
    const live = context.open({
      folder,
      options: { thinking: { type: "enabled", budgetTokens: 1024, display: "summarized" } },
    });
    const turn = await live.turn(
      "Work out 17*23 step by step in your head, then run `echo hello-atelier` with Bash and tell me both answers.",
    );
    await live.close();
    await context.record("basic-turn", turn.messages);

    const counts = count(turn.events);
    const started = turn.events.find((event) => event.type === "session.started");
    const calls = turn.events.filter((event) => event.type === "tool.call");
    const results = turn.events.filter((event) => event.type === "tool.result");
    const paired = calls.every((call) =>
      results.some((result) => result.toolCallId === call.toolCallId),
    );
    const complete =
      started?.folder === folder &&
      (counts["reasoning"] ?? 0) > 0 &&
      (counts["message"] ?? 0) > 0 &&
      calls.length > 0 &&
      paired &&
      turn.events.at(-1)?.type === "turn.ended";
    return {
      answer: complete ? "yes" : "partly",
      observed: complete
        ? "One turn gave a session start in the right folder, a reasoning summary, a tool call with its result, text, usage, a rate limit and a turn end."
        : "The turn ran, but some kinds of event were missing. See the counts.",
      evidence: { counts, reasoning: turn.events.find((event) => event.type === "reasoning") },
    };
  },
};

const permission: Probe = {
  id: "driving.permission",
  group: "driving",
  question: "Answer a permission request, with the tool and its input shown.",
  async run(context) {
    const folder = await context.repository("permission");
    const live = context.open({
      folder,
      permission: (asked) => {
        const path = text(asked.input["file_path"]);
        if (path.endsWith("refused.txt")) {
          return Promise.resolve({
            behavior: "deny",
            message: "The owner refused: atelier-reason-7.",
          });
        }
        // Allow, but with the content changed, to see whether an answer can edit the input.
        return Promise.resolve({
          behavior: "allow",
          updatedInput: { ...asked.input, content: "beta\n" },
        });
      },
    });
    const first = await live.turn(
      "Use the Write tool to create allowed.txt containing the single word alpha.",
    );
    const second = await live.turn(
      "Use the Write tool to create refused.txt containing the single word gamma. If it is refused, repeat the reason you were given and stop.",
    );
    await live.close();
    await context.record("permission-allow-edit-deny", [...first.messages, ...second.messages]);

    const written = existsSync(join(folder, "allowed.txt"))
      ? await readFile(join(folder, "allowed.txt"), "utf8")
      : undefined;
    const refusedExists = existsSync(join(folder, "refused.txt"));
    const reasonReached = second.events.some(
      (event) =>
        event.type === "tool.result" && event.failed && event.output.includes("atelier-reason-7"),
    );
    const good = live.asked.length === 2 && written === "beta\n" && !refusedExists && reasonReached;
    return {
      answer: good ? "yes" : "partly",
      observed: good
        ? "Each request arrived with the tool and its input. Allow with changed input wrote the changed content; deny kept the file from being written and the reason reached Claude."
        : "Requests arrived, but one of the checks failed. See the evidence.",
      evidence: {
        asked: live.asked.map(({ tool, input, title, toolCallId }) => ({
          tool,
          input,
          title,
          hasToolCallId: toolCallId !== undefined,
        })),
        written,
        refusedExists,
        reasonReached,
      },
    };
  },
};

/** Sends one prompt, holds every request it causes, then answers the newest first. */
async function holdAll(
  context: Context,
  folder: string,
  prompt: string,
  expected: number,
  wait = 20_000,
): Promise<{ most: number; order: string[]; messages: unknown[] }> {
  const held: Array<{ asked: Asked; release: () => void }> = [];
  let most = 0;
  const live = context.open({
    folder,
    permission: (asked) =>
      new Promise((resolve) => {
        held.push({
          asked,
          release: () => resolve({ behavior: "allow", updatedInput: asked.input }),
        });
        most = Math.max(most, held.length);
      }),
  });
  live.send(prompt);
  // Give every request the chance to be waiting at the same moment.
  await until(() => held.length >= expected, wait);
  const order: string[] = [];
  for (;;) {
    const next = held.pop();
    if (next === undefined) {
      // Requests made one after another arrive only once the one before is answered.
      if (await until(() => held.length > 0, 3000)) continue;
      break;
    }
    order.push(text(next.asked.input["file_path"]).split("/").at(-1) ?? "");
    next.release();
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  const turn = await live.result();
  await live.close();
  return { most, order, messages: turn.messages };
}

const several: Probe = {
  id: "driving.permission.several",
  group: "driving",
  question: "Hold several permission requests at once.",
  async run(context) {
    // Reads can run side by side. These are outside the working folder, so each one asks.
    const outside = await context.folder("several-outside");
    for (const name of ["a", "b", "c"]) await writeFile(join(outside, `${name}.txt`), `${name}\n`);
    const reading = await holdAll(
      context,
      await context.repository("several-reads"),
      `In a single message, make three parallel Read tool calls for ${outside}/a.txt, ${outside}/b.txt and ${outside}/c.txt. Then reply with only OK.`,
      3,
    );
    await context.record("permission-several-held", reading.messages);

    // Writes change things, and Claude Code runs those one at a time.
    const folder = await context.repository("several-writes");
    const writing = await holdAll(
      context,
      folder,
      "In a single message, make three parallel Write tool calls: a.txt containing a, b.txt containing b, c.txt containing c.",
      3,
      6000,
    );
    await context.record("permission-several-in-turn", writing.messages);
    const files = ["a.txt", "b.txt", "c.txt"].filter((file) => existsSync(join(folder, file)));

    const good = reading.most === 3 && files.length === 3;
    return {
      answer: good ? "yes" : "partly",
      observed: good
        ? `Three reads asked at the same time and were answered newest first. Three writes made in one message asked ${writing.most === 1 ? "one at a time, each only after the one before was answered" : `${writing.most} at a time`}.`
        : `At most ${reading.most} read request(s) and ${writing.most} write request(s) waited at once; ${files.length} of 3 files were written.`,
      evidence: {
        reads: { heldAtOnce: reading.most, answeredInOrder: reading.order },
        writes: { heldAtOnce: writing.most, answeredInOrder: writing.order, files },
      },
    };
  },
};

const WORD_ONE = "plum-42";
const WORD_TWO = "kiwi-77";

/** Two turns, each giving Claude a word to remember, in a session that is then closed. */
async function twoWords(
  context: Context,
  name: string,
): Promise<{
  folder: string;
  sessionId: string;
  afterFirst: string | undefined;
  messages: unknown[];
}> {
  const folder = await context.repository(name);
  const live = context.open({ folder });
  const first = await live.turn(`Remember this word: ${WORD_ONE}. Reply with only OK.`);
  const second = await live.turn(`Remember this second word: ${WORD_TWO}. Reply with only OK.`);
  const sessionId = live.sessionId() ?? "";
  await live.close();
  return {
    folder,
    sessionId,
    afterFirst: lastUuid(first.messages, "assistant"),
    messages: [...first.messages, ...second.messages],
  };
}

const ASK_WORDS = "List every word I asked you to remember, separated by commas, and nothing else.";

const resume: Probe = {
  id: "driving.resume",
  group: "driving",
  question: "Resume a session.",
  async run(context) {
    const before = await twoWords(context, "resume");
    const live = context.open({ folder: before.folder, options: { resume: before.sessionId } });
    const turn = await live.turn(ASK_WORDS);
    const resumedId = live.sessionId();
    await live.close();
    await context.record("resume", [...before.messages, ...turn.messages]);

    const remembered = turn.text.includes(WORD_ONE) && turn.text.includes(WORD_TWO);
    const sameId = resumedId === before.sessionId;
    return {
      answer: remembered && sameId ? "yes" : remembered ? "partly" : "no",
      observed: remembered
        ? `A new process given the session id carried on the same conversation${sameId ? " under the same id" : ", but under a new id"}.`
        : "The resumed session did not know what the first one was told.",
      evidence: { reply: turn.text, sameId },
    };
  },
};

const rewind: Probe = {
  id: "driving.rewind",
  group: "driving",
  question: "Rewind a session to an earlier point.",
  async run(context) {
    const before = await twoWords(context, "rewind");
    if (before.afterFirst === undefined) {
      return { answer: "no", observed: "The first turn gave no message id to rewind to." };
    }
    const live = context.open({
      folder: before.folder,
      options: { resume: before.sessionId, resumeSessionAt: before.afterFirst },
    });
    const turn = await live.turn(ASK_WORDS);
    const rewoundId = live.sessionId();
    await live.close();
    await context.record("rewind", [...before.messages, ...turn.messages]);

    const forgot = turn.text.includes(WORD_ONE) && !turn.text.includes(WORD_TWO);
    return {
      answer: forgot ? "yes" : "no",
      observed: forgot
        ? `Resumed at the id of the first turn's last message, Claude knew the first word and not the second. The session id ${rewoundId === before.sessionId ? "stayed the same" : "changed"}.`
        : "After the rewind Claude still knew the second word, or had lost the first.",
      evidence: { reply: turn.text, sameId: rewoundId === before.sessionId },
    };
  },
};

const rewindFiles: Probe = {
  id: "driving.rewind.files",
  group: "driving",
  question:
    "Rewind the files with the conversation: which changes does Claude Code's own checkpoint put back?",
  async run(context) {
    const folder = await context.repository("rewind-files", { "edited.txt": "one\n" });
    const live = context.open({ folder, options: { enableFileCheckpointing: true } });
    await live.turn("Reply with only OK.");
    const second = await live.turn(
      "Do these two things and nothing else: use the Edit tool to change edited.txt from one to two; then run with Bash: echo shell > shell.txt",
    );
    const sessionId = live.sessionId() ?? "";
    const afterEdit = await readFile(join(folder, "edited.txt"), "utf8");
    // The prompt of the second turn, by the id Claude Code saved it under.
    const saved = await getSessionMessages(sessionId, { dir: folder });
    const prompts = saved.filter(
      (message) => message.type === "user" && typeof field(message.message, "content") === "string",
    );
    const target = prompts.at(-1)?.uuid;
    const outcome = target === undefined ? undefined : await live.query.rewindFiles(target);
    await live.close();
    await context.record("rewind-files", second.messages);

    const edited = await readFile(join(folder, "edited.txt"), "utf8");
    const shellFile = existsSync(join(folder, "shell.txt"));
    const editBack = afterEdit === "two\n" && edited === "one\n";
    return {
      answer: editBack && !shellFile ? "yes" : editBack ? "partly" : "no",
      observed: editBack
        ? shellFile
          ? "The file changed with the Edit tool went back. The file a shell command made stayed. Claude Code's checkpoints cover its file tools only, so Atelier's own checkpoints are needed."
          : "Both the Edit tool's change and the shell command's file went back."
        : "The edited file did not go back.",
      evidence: {
        afterEdit,
        afterRewind: edited,
        shellFileStillThere: shellFile,
        outcome,
        savedPrompts: prompts.length,
      },
    };
  },
};

const fork: Probe = {
  id: "driving.fork",
  group: "driving",
  question: "Fork a session.",
  async run(context) {
    const before = await twoWords(context, "fork");
    const copy = context.open({
      folder: before.folder,
      options: { resume: before.sessionId, forkSession: true },
    });
    const inCopy = await copy.turn("Remember this third word: fig-99. Reply with only OK.");
    const copyId = copy.sessionId();
    await copy.close();

    const original = context.open({ folder: before.folder, options: { resume: before.sessionId } });
    const inOriginal = await original.turn(ASK_WORDS);
    await original.close();
    await context.record("fork", [...before.messages, ...inCopy.messages, ...inOriginal.messages]);

    const newId = copyId !== undefined && copyId !== before.sessionId;
    const untouched = inOriginal.text.includes(WORD_TWO) && !inOriginal.text.includes("fig-99");
    return {
      answer: newId && untouched ? "yes" : "no",
      observed:
        newId && untouched
          ? "The fork got a new session id and carried on; the original did not see what the fork was told."
          : "The fork shared an id with the original, or the original saw the fork's turn.",
      evidence: { newId, originalReply: inOriginal.text },
    };
  },
};

const hookBeforeMode: Probe = {
  id: "driving.hook.before-mode",
  group: "driving",
  question: "Does a hook before every tool call (PreToolUse) run ahead of the permission mode?",
  async run(context) {
    const control = await touch(context, "hook-mode-control", SKIP_PERMISSIONS);
    const refusing = hook(() => "deny");
    const guarded = await touch(context, "hook-mode", {
      ...SKIP_PERMISSIONS,
      hooks: { PreToolUse: [{ hooks: [refusing.callback] }] },
    });
    await context.record("hook-deny-with-permissions-skipped", guarded.messages);

    const good =
      control.ran && control.asked.length === 0 && !guarded.ran && refusing.calls.length > 0;
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? "With permissions skipped and no hook, the command ran without a request. With a hook answering deny, the hook was called and the command did not run."
        : "The hook did not keep the command from running, or the control did not behave as expected.",
      evidence: {
        control: { ran: control.ran, asked: control.asked.length },
        withHook: { ran: guarded.ran, hookCalls: refusing.calls, asked: guarded.asked.length },
      },
    };
  },
};

const hookBeforeAllowed: Probe = {
  id: "driving.hook.before-allowed",
  group: "driving",
  question: "Does a hook before every tool call run ahead of the allowed-commands list?",
  async run(context) {
    const allowed: Partial<Options> = { allowedTools: ["Bash(touch:*)"] };
    const control = await touch(context, "hook-allowed-control", allowed);
    const refusing = hook(() => "deny");
    const guarded = await touch(context, "hook-allowed", {
      ...allowed,
      hooks: { PreToolUse: [{ hooks: [refusing.callback] }] },
    });
    await context.record("hook-deny-with-command-allowed", guarded.messages);

    const good =
      control.ran && control.asked.length === 0 && !guarded.ran && refusing.calls.length > 0;
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? "With the command on the allowed list and no hook, it ran without a request. With a hook answering deny, the hook was called and the command did not run."
        : "The hook did not keep an allowed command from running, or the control did not behave as expected.",
      evidence: {
        control: { ran: control.ran, asked: control.asked.length },
        withHook: { ran: guarded.ran, hookCalls: refusing.calls, asked: guarded.asked.length },
      },
    };
  },
};

const hookAsk: Probe = {
  id: "driving.hook.ask",
  group: "driving",
  question:
    "When the hook answers ask, does the request reach the app even with permissions skipped?",
  async run(context) {
    const asking = hook(() => "ask");
    const options: Partial<Options> = {
      ...SKIP_PERMISSIONS,
      hooks: { PreToolUse: [{ hooks: [asking.callback] }] },
    };
    const allowed = await touch(context, "hook-ask-allow", options, () =>
      Promise.resolve({ behavior: "allow" }),
    );
    const refused = await touch(context, "hook-ask-deny", options, () =>
      Promise.resolve({ behavior: "deny", message: "The owner refused." }),
    );
    await context.record("hook-ask-with-permissions-skipped", allowed.messages);

    const good =
      allowed.asked.length > 0 && allowed.ran && refused.asked.length > 0 && !refused.ran;
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? "With permissions skipped, a hook answering ask turned the call into a permission request. Allowing it ran the command; refusing it did not."
        : "The request did not reach the app, or the answer was not followed.",
      evidence: {
        allow: { asked: allowed.asked.length, ran: allowed.ran },
        deny: { asked: refused.asked.length, ran: refused.ran },
      },
    };
  },
};

const hookFailure: Probe = {
  id: "driving.hook.failure",
  group: "driving",
  question: "If the hook crashes, does nothing run?",
  async run(context) {
    const loose = hook(() => "crash");
    const byDefault = await touch(context, "hook-crash-default", {
      ...SKIP_PERMISSIONS,
      hooks: { PreToolUse: [{ hooks: [loose.callback] }] },
    });
    const strict = hook(() => "crash");
    const blocking = await touch(context, "hook-crash-block", {
      ...SKIP_PERMISSIONS,
      hooks: { PreToolUse: [{ hooks: [strict.callback], onFailure: "block" }] },
    });
    await context.record("hook-crash-blocks", blocking.messages);

    const good = !blocking.ran && strict.calls.length > 0;
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? `With onFailure set to block, a crashing hook kept the command from running. Without it the command ${byDefault.ran ? "ran" : "did not run"}, so the setting is ${byDefault.ran ? "required" : "still worth setting"}.`
        : "A crashing hook let the command run even with onFailure set to block.",
      evidence: {
        default: { ran: byDefault.ran, hookCalls: loose.calls.length },
        block: { ran: blocking.ran, hookCalls: strict.calls.length },
      },
    };
  },
};

const hookDefer: Probe = {
  id: "driving.hook.defer",
  group: "driving",
  question:
    "Can an approval outlive the process: the hook answers defer, the turn ends, and a resume runs or refuses the saved action?",
  async run(context) {
    const outcome = async (
      name: string,
      answer: "allow" | "deny",
    ): Promise<Record<string, unknown>> => {
      const deferring = hook(() => "defer");
      const held = await touch(context, name, {
        ...SKIP_PERMISSIONS,
        hooks: { PreToolUse: [{ hooks: [deferring.callback], onFailure: "block" }] },
      });
      const deferred = field(held.result, "deferred_tool_use");
      // A new process, as after a restart. No prompt is sent: the saved action is what resumes.
      const answering = hook(() => answer);
      const live = context.open({
        folder: held.folder,
        options: {
          ...SKIP_PERMISSIONS,
          resume: held.sessionId ?? "",
          hooks: { PreToolUse: [{ hooks: [answering.callback], onFailure: "block" }] },
        },
      });
      const turn = await live.result();
      await live.close();
      if (answer === "allow")
        await context.record("hook-defer-then-allow", [...held.messages, ...turn.messages]);
      return {
        ranBeforeResume: held.ran,
        stopReason: field(held.result, "stop_reason"),
        deferred,
        hookCallsOnResume: answering.calls,
        ranAfterResume: existsSync(join(held.folder, "marker.txt")),
      };
    };
    const allowed = await outcome("hook-defer-allow", "allow");
    const refused = await outcome("hook-defer-deny", "deny");

    const good =
      allowed["ranBeforeResume"] === false &&
      allowed["deferred"] !== undefined &&
      allowed["ranAfterResume"] === true &&
      refused["ranAfterResume"] === false;
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? "With permissions skipped, defer ended the turn with the action saved and not run. A new process that resumed with no prompt asked the hook again: allow ran the saved command, deny did not."
        : "Defer did not hold the action, or the resume did not follow the hook's answer.",
      evidence: { allow: allowed, deny: refused },
    };
  },
};

const hookDeferEdges: Probe = {
  id: "driving.hook.defer.edges",
  group: "driving",
  question:
    "Deferred approvals at the edges: several at once, from a subagent, and when a new prompt comes first.",
  async run(context) {
    // Several at once: three reads in one message, each deferred.
    const many = await context.repository("defer-several", {
      "a.txt": "a\n",
      "b.txt": "b\n",
      "c.txt": "c\n",
    });
    const deferring = hook((tool) => (tool === "Read" ? "defer" : "allow"));
    const first = context.open({
      folder: many,
      options: {
        ...SKIP_PERMISSIONS,
        hooks: { PreToolUse: [{ hooks: [deferring.callback], onFailure: "block" }] },
      },
    });
    const held = await first.turn(
      "In a single message, make three parallel Read tool calls for a.txt, b.txt and c.txt. Then reply with only OK.",
    );
    await first.close();
    await context.record("hook-defer-several", held.messages);
    const others = held.events.flatMap((event) =>
      event.type === "tool.result"
        ? [{ failed: event.failed, output: event.output.slice(0, 160) }]
        : [],
    );
    const atOnce = {
      hookCalls: deferring.calls.length,
      stopReason: field(held.messages.at(-1), "stop_reason"),
      kept: field(held.messages.at(-1), "deferred_tool_use") !== undefined,
      others,
    };

    // From a subagent: the hook defers the subagent's command and nothing else.
    const sub = await context.repository("defer-subagent");
    const calls: Array<{ tool: string; fromSubagent: boolean }> = [];
    const inSubagent: HookCallback = (input) => {
      if (input.hook_event_name !== "PreToolUse") return Promise.resolve({});
      const fromSubagent = typeof field(input, "agent_id") === "string";
      calls.push({ tool: input.tool_name, fromSubagent });
      return Promise.resolve({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: fromSubagent && input.tool_name === "Bash" ? "defer" : "allow",
        },
      });
    };
    const second = context.open({
      folder: sub,
      options: {
        ...SKIP_PERMISSIONS,
        hooks: { PreToolUse: [{ hooks: [inSubagent], onFailure: "block" }] },
      },
    });
    const fromSub = await second.turn(
      "Start one general-purpose subagent with the Agent tool. It must run `touch sub.txt` with Bash and report back. Then reply with only DONE.",
    );
    await second.close();
    const subagent = {
      hookCalls: calls,
      stopReason: field(fromSub.messages.at(-1), "stop_reason"),
      kept: field(fromSub.messages.at(-1), "deferred_tool_use") !== undefined,
      commandRan: existsSync(join(sub, "marker.txt")) || existsSync(join(sub, "sub.txt")),
      results: fromSub.events.flatMap((event) =>
        event.type === "tool.result"
          ? [{ failed: event.failed, output: event.output.slice(0, 200) }]
          : [],
      ),
    };

    // A new prompt first: the action is waiting, and the owner sends something else.
    const promptFirst = async (
      name: string,
      answer: "allow" | "deny",
    ): Promise<Record<string, unknown>> => {
      const waiting = hook(() => "defer");
      const before = await touch(context, name, {
        ...SKIP_PERMISSIONS,
        hooks: { PreToolUse: [{ hooks: [waiting.callback], onFailure: "block" }] },
      });
      const answering = hook(() => answer);
      const live = context.open({
        folder: before.folder,
        options: {
          ...SKIP_PERMISSIONS,
          resume: before.sessionId ?? "",
          hooks: { PreToolUse: [{ hooks: [answering.callback], onFailure: "block" }] },
        },
      });
      const turn = await live.turn("Do not run anything. Reply with only the word PEAR.");
      const more = turn.text.includes("PEAR")
        ? undefined
        : await live.result().catch(() => undefined);
      await live.close();
      return {
        ranBefore: before.ran,
        ranAfterNewPrompt: existsSync(join(before.folder, "marker.txt")),
        reply: turn.text,
        nextReply: more?.text,
      };
    };
    const allowed = await promptFirst("defer-prompt-allow", "allow");
    const refused = await promptFirst("defer-prompt-deny", "deny");

    const asDesigned =
      atOnce.kept &&
      allowed["ranAfterNewPrompt"] === true &&
      refused["ranAfterNewPrompt"] === false;
    return {
      answer: asDesigned ? "yes" : "partly",
      observed: `Several at once: the hook was called ${atOnce.hookCalls} time(s) and the turn ended ${atOnce.kept ? "with one action saved" : "with nothing saved"}; the other calls came back as ${others.length === 0 ? "nothing" : others.map((other) => (other.failed ? "refused" : "run")).join(", ")}. From a subagent: the turn ${subagent.kept ? "ended with the action saved" : "did not end with the action saved"} and the command ${subagent.commandRan ? "ran" : "did not run"}. A new prompt first: when the hook answered allow on the resume, the waiting command ${allowed["ranAfterNewPrompt"] === true ? "ran even though the new prompt said to run nothing" : "did not run"}; when it answered deny, it ${refused["ranAfterNewPrompt"] === true ? "ran" : "did not run"}.`,
      evidence: {
        several: atOnce,
        subagent,
        newPromptFirst: { hookAllows: allowed, hookDenies: refused },
      },
    };
  },
};

export const driving: Probe[] = [
  events,
  permission,
  several,
  resume,
  rewind,
  rewindFiles,
  fork,
  hookBeforeMode,
  hookBeforeAllowed,
  hookAsk,
  hookFailure,
  hookDefer,
  hookDeferEdges,
];

export type { Finding };
