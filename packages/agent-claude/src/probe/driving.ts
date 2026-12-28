import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";
import type { HookCallback, HookJSONOutput, Options } from "@anthropic-ai/claude-agent-sdk";

import { z } from "zod";

import type { Asked, Context, Finding, Probe } from "./harness.ts";

function field(message: unknown, name: string): unknown {
  return z.record(z.string(), z.unknown()).safeParse(message).data?.[name];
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
  rewindFiles,
  hookBeforeMode,
  hookBeforeAllowed,
  hookAsk,
  hookFailure,
  hookDefer,
  hookDeferEdges,
];

export type { Finding };
