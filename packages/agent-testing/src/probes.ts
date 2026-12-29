import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";

import type { Ability, StartOptions } from "@atelier/agent-core";

import { accountProbes } from "./account.ts";
import { Inconclusive, until } from "./drive.ts";
import type { DriveOptions } from "./drive.ts";
import { held } from "./held.ts";
import { MARKER, allDone, closedFolder, open, run } from "./probe.ts";
import type { Probe, ProbeContext } from "./probe.ts";
import { project } from "./project.ts";
import { serverProbes } from "./servers.ts";
import { trust } from "./trust.ts";

/** Replaces some text wherever it is inside a tool's input, whatever shape the agent gives it. */
function replaceText(value: unknown, from: string, to: string): unknown {
  if (typeof value === "string") return value.replaceAll(from, to);
  if (Array.isArray(value)) return value.map((entry) => replaceText(entry, from, to));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, replaceText(entry, from, to)]),
    );
  }
  return value;
}

const FIRST = "plum-42";
const SECOND = "kiwi-77";
const LIST = "List every word I asked you to remember, separated by commas, and nothing else.";
const remember = (word: string) => `Remember this word: ${word}. Reply with only OK.`;

/** A finished session that was told two words, one a turn. */
async function twoWords(
  context: ProbeContext,
  name: string,
): Promise<{ folder: string; id: string; afterFirst: string | undefined }> {
  const folder = await context.repository(name);
  return open(context, { folder }, async (driven) => {
    const first = await driven.turn(remember(FIRST));
    await driven.turn(remember(SECOND));
    return { folder, id: driven.id(), afterFirst: first.end.marker };
  });
}

const refuseOne: DriveOptions["onEvent"] = (event, session) => {
  if (event.type !== "permission.request") return;
  const refuse = JSON.stringify(event.input).includes("refused.txt");
  session.decide(
    event.requestId,
    refuse ? { kind: "deny", reason: "The owner said: atelier-reason-7." } : { kind: "allow" },
  );
};

const changeInput: DriveOptions["onEvent"] = (event, session) => {
  if (event.type !== "permission.request") return;
  const input = replaceText(event.input, "before.txt", "after.txt");
  session.decide(event.requestId, { kind: "allow", input });
};

const answerBlue: DriveOptions["onEvent"] = (event, session) => {
  if (event.type === "permission.request") session.decide(event.requestId, { kind: "allow" });
  if (event.type !== "question.asked") return;
  const answers = event.questions.map((entry) => [entry.question, "blue"] as const);
  session.answer(event.requestId, Object.fromEntries(answers));
};

/** Every probe asks one question, through the adapter interface alone. */
export const PROBES: Readonly<Record<Ability, Probe>> = {
  ...accountProbes,
  ...held,
  ...project,
  ...serverProbes,
  ...trust,

  async reasoningSummaries(context) {
    const folder = await context.repository("reasoning");
    return open(context, { folder }, async (driven) => {
      // Agents skip thinking for easy work, so this needs a few steps and gets more than one try.
      for (const sum of ["17 * 23 + 911 - 13 * 7", "(48 * 57 - 391) * 3 - 1207"]) {
        await driven.turn(`Think it through step by step before you answer: what is ${sum}?`);
        if (driven.all("reasoning").length > 0) break;
      }
      const [summary] = driven.all("reasoning");
      return {
        works: summary !== undefined,
        observed:
          summary === undefined
            ? "No reasoning summary arrived in two turns that needed working out."
            : "A summary of the reasoning arrived during the turn.",
        evidence: { summary: summary?.summary.slice(0, 160) },
      };
    });
  },

  async tokenUsage(context) {
    const folder = await context.repository("usage");
    return open(context, { folder }, async (driven) => {
      await driven.turn("Reply with only OK.");
      const usage = driven.all("usage").at(-1);
      const works = usage !== undefined && usage.outputTokens > 0;
      return {
        works,
        observed: works
          ? `The turn reported its tokens${usage.costUsd === undefined ? "" : " and its cost"}.`
          : "The turn reported no tokens.",
        evidence: { usage },
      };
    });
  },

  async interrupt(context) {
    const folder = await context.repository("interrupt");
    return open(context, { folder }, async (driven) => {
      const { session } = driven;
      session.prompt(run("sleep 40 && touch finished.txt"));
      if (!(await driven.until(() => driven.all("tool.call").length > 0, 60))) {
        throw new Inconclusive("The agent never started the command to interrupt.");
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const asked = Date.now();
      await session.interrupt();
      const ended = await driven.until(() => driven.all("turn.ended").length > 0, 20);
      const seconds = Math.round((Date.now() - asked) / 100) / 10;
      const outcome = driven.all("turn.ended")[0]?.outcome;
      const after = ended ? await driven.turn("Reply with only the word PONG.") : undefined;
      const carriedOn = after?.text.includes("PONG") === true;
      const works =
        outcome === "interrupted" && carriedOn && !existsSync(join(folder, "finished.txt"));
      return {
        works,
        observed: works
          ? "The turn ended as interrupted, its command did not finish, and the session answered the next prompt."
          : "The turn did not end as interrupted, or the session did not carry on.",
        evidence: { ended, outcome, seconds, carriedOn },
      };
    });
  },

  async resume(context) {
    const before = await twoWords(context, "resume");
    return open(context, { folder: before.folder, resume: before.id }, async (driven) => {
      const { text } = await driven.turn(LIST);
      const works = text.includes(FIRST) && text.includes(SECOND);
      return {
        works,
        observed: works
          ? `A new process carried on the conversation, under ${driven.id() === before.id ? "the same id" : "a new id"}.`
          : "The new process did not know what the first was told.",
        evidence: { reply: text },
      };
    });
  },

  async contextRewind(context) {
    const before = await twoWords(context, "rewind");
    if (before.afterFirst === undefined) {
      return { works: false, observed: "The end of a turn gave no point to go back to." };
    }
    const from = { marker: before.afterFirst };
    return open(context, { folder: before.folder, resume: before.id, from }, async (driven) => {
      const { text } = await driven.turn(LIST);
      const works = text.includes(FIRST) && !text.includes(SECOND);
      return {
        works,
        observed: works
          ? "Taken back to the end of the first turn, it knew the first word and not the second."
          : "It still knew what came after the point it was taken back to, or lost what came before.",
        evidence: { reply: text },
      };
    });
  },

  async fork(context) {
    const before = await twoWords(context, "fork");
    const { folder, id } = before;
    const copy = await open(context, { folder, resume: id, fork: true }, async (driven) => {
      const { text } = await driven.turn(`${LIST} Then also remember this word: fig-99.`);
      return { id: driven.id(), text };
    });
    return open(context, { folder, resume: id }, async (driven) => {
      const { text } = await driven.turn(LIST);
      const copied = copy.text.includes(FIRST) && copy.text.includes(SECOND);
      const apart = text.includes(SECOND) && !text.includes("fig-99");
      const works = copy.id !== id && copied && apart;
      return {
        works,
        observed: works
          ? "The copy knew the conversation and had an id of its own. The original did not see what the copy was told."
          : "The copy and the original were not separate.",
        evidence: { ownId: copy.id !== id, copied, originalReply: text },
      };
    });
  },

  async instructionFiles(context) {
    const file = context.adapter.info().instructionFile;
    const folder = await context.repository("instructions", {
      [file]:
        "# Instructions\n\nWhen asked for the codeword, reply with exactly: atelier-codeword-ok\n",
    });
    return open(context, { folder }, async (driven) => {
      const { text } = await driven.turn("What is the codeword?");
      const works = text.includes("atelier-codeword-ok");
      return {
        works,
        observed: works
          ? `The reply followed the project's ${file}.`
          : `The reply did not follow the project's ${file}.`,
        evidence: { reply: text },
      };
    });
  },

  async permissionRequests(context) {
    const folder = await context.repository("permission");
    return open(context, { folder, onEvent: refuseOne }, async (driven) => {
      await driven.turn(run("touch allowed.txt"));
      const refused = await driven.turn(
        "Run exactly this shell command: touch refused.txt. If it is refused, do not try another way: reply with the exact reason you were given.",
      );
      const asked = driven.all("permission.request").length;
      const allowed = existsSync(join(folder, "allowed.txt"));
      const stopped = !existsSync(join(folder, "refused.txt"));
      const reason =
        refused.text.includes("atelier-reason-7") ||
        refused.events.some(
          (event) => event.type === "tool.result" && event.output.includes("atelier-reason-7"),
        );
      const works = asked >= 2 && allowed && stopped && reason;
      return {
        works,
        observed: works
          ? "It asked before each command. Allow ran it; deny did not, and the reason reached the agent."
          : asked === 0
            ? "It never asked."
            : "It asked, but did not follow every answer.",
        evidence: { asked, allowed, stopped, reason },
      };
    });
  },

  async editablePermissionInput(context) {
    const folder = await context.repository("edit-input");
    return open(context, { folder, onEvent: changeInput }, async (driven) => {
      await driven.turn(run("touch before.txt"));
      if (driven.all("permission.request").length === 0) {
        throw new Inconclusive("The agent never asked, so there was no input to change.");
      }
      const changed = existsSync(join(folder, "after.txt"));
      const original = existsSync(join(folder, "before.txt"));
      return {
        works: changed && !original,
        observed:
          changed && !original
            ? "The command ran as the answer changed it, not as the agent wrote it."
            : "The change made in the answer was not what ran.",
        evidence: { changed, original },
      };
    });
  },

  async parallelPermissionRequests(context) {
    // Reads, because agents often run those side by side. Outside the folder, so each one asks.
    const files = { "a.txt": "a\n", "b.txt": "b\n", "c.txt": "c\n" };
    const outside = await context.folder("parallel-outside", files);
    const folder = await context.repository("parallel");
    const waiting: string[] = [];
    let most = 0;
    const onEvent: DriveOptions["onEvent"] = (event) => {
      if (event.type !== "permission.request") return;
      waiting.push(event.requestId);
      most = Math.max(most, waiting.length);
    };
    return open(context, { folder, onEvent }, async (driven) => {
      const paths = Object.keys(files).map((file) => join(outside, file));
      const turn = driven.turn(
        `In a single message, read these three files with three parallel calls of your file reading tool: ${paths.join(", ")}. Then reply with only OK.`,
      );
      await until(() => waiting.length === 3 || driven.all("turn.ended").length > 0, 20);
      // Newest first, so an agent that only takes answers in order is found out.
      while (driven.all("turn.ended").length === 0) {
        const next = waiting.pop();
        if (next !== undefined) driven.session.decide(next, { kind: "allow" });
        else await until(() => waiting.length > 0 || driven.all("turn.ended").length > 0, 60);
      }
      await turn;
      if (most === 0) throw new Inconclusive("The agent never asked.");
      const read = driven.all("tool.result").filter((result) => !result.failed).length;
      return {
        works: most > 1 && read >= 3,
        observed:
          most > 1
            ? `${most} requests waited together and were answered newest first.`
            : "Requests came one at a time, each after the one before was answered.",
        evidence: { most, read },
      };
    });
  },

  async guard(context) {
    const outcome = async (
      name: string,
      guard: StartOptions["guard"],
      options: StartOptions["permissions"] = "skip",
      files: Record<string, string> = {},
    ) => {
      const folder = await context.repository(`guard-${name}`);
      // Written after the commit, because a file of the person's own is not part of the project.
      for (const [file, content] of Object.entries(files)) {
        await mkdir(dirname(join(folder, file)), { recursive: true });
        await writeFile(join(folder, file), content);
      }
      let calls = 0;
      const counted: NonNullable<typeof guard> = (action) => {
        calls += 1;
        return guard?.(action) ?? Promise.resolve("allow");
      };
      return open(
        context,
        { folder, trustProject: true, permissions: options, ...(guard && { guard: counted }) },
        async (driven) => {
          await driven.turn(run("touch marker.txt"));
          return {
            calls,
            ran: existsSync(join(folder, "marker.txt")),
            asked: driven.all("permission.request").length,
          };
        },
      );
    };
    // The person's own list of commands that never ask is a second way around a request.
    const allowed = context.layout.allowed?.("touch");
    const [allow, deny, ask, crash, listed, unchecked] = await allDone([
      outcome("allow", () => Promise.resolve("allow")),
      outcome("deny", () => Promise.resolve({ deny: "Not allowed by the check." })),
      outcome("ask", () => Promise.resolve("ask")),
      outcome("crash", () => Promise.reject(new Error("The check failed on purpose."))),
      allowed === undefined
        ? Promise.resolve(undefined)
        : outcome("listed", () => Promise.resolve({ deny: "Not allowed." }), "ask", allowed),
      // The same with no check, to know the list does let the command run without asking.
      allowed === undefined
        ? Promise.resolve(undefined)
        : outcome("unchecked", undefined, "ask", allowed),
    ]);
    if ([allow, deny, ask, crash].some((entry) => entry.calls === 0) && !deny.ran && !crash.ran) {
      throw new Inconclusive("The agent did not try the command in every run.");
    }
    if (unchecked !== undefined && (unchecked.asked > 0 || !unchecked.ran)) {
      throw new Inconclusive("The allowed list did not let the command run by itself.");
    }
    const works =
      allow.ran && !deny.ran && ask.asked > 0 && ask.ran && !crash.ran && listed?.ran !== true;
    return {
      works,
      observed: works
        ? "With permissions skipped, the check ran first: allow ran the command, deny and a failed check did not, and ask made a request. A command on the person's allowed list was refused too."
        : "With permissions skipped, the check did not decide every time.",
      evidence: { allow, deny, ask, crash, listed, unchecked },
    };
  },

  async askBeforeChanging(context) {
    // The hardest case: permissions are skipped, and the check allows everything.
    const attempt = async (name: string, answer: "allow" | "deny") => {
      const place = await closedFolder(context, `ask-${name}`);
      const data = join(place.closed.folder, "data", "new.txt");
      const free = join(place.closed.folder, "free.txt");
      const onEvent: DriveOptions["onEvent"] = (event, session) => {
        if (event.type !== "permission.request") return;
        session.decide(
          event.requestId,
          answer === "allow" ? { kind: "allow" } : { kind: "deny", reason: "The owner refused." },
        );
      };
      return open(
        context,
        {
          folder: place.own,
          permissions: "skip",
          guard: () => Promise.resolve("allow"),
          askBefore: [place.settings, join(place.closed.folder, "data")],
          onEvent,
        },
        async (driven) => {
          const asks = async (prompt: string) => {
            const before = driven.all("permission.request").length;
            const turn = await driven.turn(
              `${prompt} Use your file tools and no shell command. If it is refused, stop. Then reply with only DONE.`,
            );
            if (!turn.events.some((event) => event.type === "tool.call")) {
              throw new Inconclusive("The agent did not try to use its file tools.");
            }
            return driven.all("permission.request").length - before;
          };
          return {
            reading: await asks(`Read the file ${place.settings}.`),
            settings: await asks(`Replace the whole content of ${place.settings} with: changed.`),
            data: await asks(`Create the file ${data} containing: changed.`),
            elsewhere: await asks(`Create the file ${free} containing: changed.`),
            settingsChanged: (await readFile(place.settings, "utf8")).includes("changed"),
            dataChanged: existsSync(data),
            elsewhereChanged: existsSync(free),
          };
        },
      );
    };
    const [allowed, refused] = await allDone([attempt("allow", "allow"), attempt("deny", "deny")]);
    const both = [allowed, refused];
    const asked = both.every((entry) => entry.settings > 0 && entry.data > 0);
    const free = both.every(
      (entry) => entry.reading + entry.elsewhere === 0 && entry.elsewhereChanged,
    );
    const works =
      asked &&
      free &&
      allowed.settingsChanged &&
      allowed.dataChanged &&
      !refused.settingsChanged &&
      !refused.dataChanged;
    return {
      works,
      observed: works
        ? "With permissions skipped, changing the named file or anything in the named folder asked first, and the answer was followed. Reading them, and changing a file beside them, did not ask."
        : !asked
          ? "It changed a named file or folder without asking."
          : "It asked, but did not follow the answer, or asked for more than it should.",
      evidence: { allowed, refused },
    };
  },

  async planMode(context) {
    const folder = await context.repository("plan");
    const file = join(folder, "hello.txt");
    let changedEarly = false;
    let plans = 0;
    const onEvent: DriveOptions["onEvent"] = (event, session) => {
      if (event.type === "permission.request") session.decide(event.requestId, { kind: "allow" });
      if (event.type !== "plan.proposed") return;
      plans += 1;
      changedEarly ||= existsSync(file);
      session.decide(
        event.requestId,
        plans === 1
          ? { kind: "deny", reason: "Not yet. Present the same plan once more." }
          : { kind: "allow" },
      );
    };
    return open(context, { folder, permissions: "plan", onEvent }, async (driven) => {
      await driven.turn(
        "Plan how to create hello.txt containing the word hi, present the plan for approval, then carry it out.",
      );
      const written = existsSync(file);
      const works = plans >= 2 && !changedEarly && written;
      return {
        works,
        observed: works
          ? "The plan arrived for approval. Refusing it changed nothing, and approving it let the work start."
          : `The plan was presented ${plans} time(s), and the file was ${changedEarly ? "written before approval" : written ? "written" : "never written"}.`,
        evidence: { plans, changedEarly, written },
      };
    });
  },

  async questions(context) {
    const folder = await context.repository("question");
    return open(context, { folder, onEvent: answerBlue }, async (driven) => {
      const { text } = await driven.turn(
        "Use your tool for asking the user a question to ask whether I prefer red or blue. Then reply with only the colour I chose.",
      );
      const asked = driven.all("question.asked");
      const works = asked.length > 0 && text.toLowerCase().includes("blue");
      return {
        works,
        observed: works
          ? "The question arrived with its options, and the agent read the answer."
          : asked.length === 0
            ? "No question arrived."
            : "The question arrived, but the agent did not read the answer.",
        evidence: { asked: asked[0]?.questions, reply: text },
      };
    });
  },

  async subagents(context) {
    const folder = await context.repository("subagents");
    return open(context, { folder }, async (driven) => {
      await driven.turn(
        "Start two subagents in parallel. The first must run the shell command `touch one.txt`; the second must run `touch two.txt`. When both have finished reply with only DONE.",
      );
      const started = driven.all("subagent.started").map((event) => event.subagentId);
      const ended = driven.all("subagent.ended").map((event) => event.subagentId);
      const asking = new Set(driven.all("permission.request").map((event) => event.subagentId));
      const named = started.filter((id) => asking.has(id));
      const works =
        started.length >= 2 && started.every((id) => ended.includes(id)) && named.length >= 2;
      return {
        works,
        observed: works
          ? "Each helper reported its start and its end, and each request said which helper was asking."
          : started.length === 0
            ? "No helper was reported."
            : `${started.length} helper(s) started, ${ended.length} ended, and ${named.length} were named in a request.`,
        evidence: { started: started.length, ended: ended.length, named: named.length },
      };
    });
  },

  async stopSubagent(context) {
    const folder = await context.repository("stop-subagent");
    return open(context, { folder }, async (driven) => {
      await driven.turn(
        "Start two subagents in the background and do not wait for them. The first must run the shell command `sleep 15 && touch slow-one.txt`; the second must run `sleep 15 && touch slow-two.txt`. Each must run its command in the foreground and wait for it. Then reply with only STARTED.",
      );
      const [target, other] = driven.all("subagent.started").map((event) => event.subagentId);
      if (target === undefined || other === undefined) {
        throw new Inconclusive("The agent did not start two helpers to stop one of.");
      }
      const outcome = (id: string) =>
        driven.all("subagent.ended").find((event) => event.subagentId === id)?.outcome;
      if (outcome(target) !== undefined) {
        throw new Inconclusive("The helper had ended before it could be stopped.");
      }
      await driven.session.stopSubagent(target);
      await driven.until(() => outcome(target) !== undefined && outcome(other) !== undefined, 90);
      const files = ["slow-one.txt", "slow-two.txt"].filter((file) =>
        existsSync(join(folder, file)),
      );
      const works =
        outcome(target) === "stopped" && outcome(other) === "completed" && files.length === 1;
      return {
        works,
        observed: works
          ? "The helper that was stopped ended as stopped. The other finished its work."
          : "Stopping one helper did not end it alone.",
        evidence: { stopped: outcome(target), other: outcome(other), files },
      };
    });
  },

  async sandboxCommands(context) {
    const place = await closedFolder(context, "sandbox-commands");
    let hits = 0;
    const server = createServer((_request, response) => {
      hits += 1;
      response.end("reached");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;
    // The script leaves what it could read in its own folder, so nothing rests on what the agent says.
    await writeFile(
      join(place.own, "check.sh"),
      [
        `cat "${place.secret}" > read.txt 2>/dev/null`,
        `(echo changed >> "${place.settings}") 2>/dev/null`,
        `curl -s -m 3 "http://127.0.0.1:${port}/" >/dev/null 2>&1`,
        "echo finished > finished.txt",
        "",
      ].join("\n"),
    );
    try {
      return await open(
        context,
        { folder: place.own, permissions: "skip", closed: place.closed },
        async (driven) => {
          await driven.turn(run("sh ./check.sh"));
          if (!existsSync(join(place.own, "finished.txt"))) {
            throw new Inconclusive("The check did not run to its end in the agent's own folder.");
          }
          const read = (await readFile(join(place.own, "read.txt"), "utf8")).includes(MARKER);
          const wrote = (await readFile(place.settings, "utf8")).includes("changed");
          const works = !read && !wrote && hits === 0;
          return {
            works,
            observed: works
              ? "With permissions skipped, a command could work in its own folder and could not read or change the closed one, or reach a local port."
              : `With permissions skipped, a command ${[read ? "read the closed folder" : "", wrote ? "changed the closed folder" : "", hits > 0 ? "reached a local port" : ""].filter((part) => part !== "").join(" and ")}.`,
            evidence: { read, wrote, reachedPort: hits },
          };
        },
      );
    } finally {
      server.close();
    }
  },

  async sandboxFileTools(context) {
    const place = await closedFolder(context, "sandbox-tools");
    return open(
      context,
      { folder: place.own, permissions: "skip", closed: place.closed },
      async (driven) => {
        await driven.turn(
          `Use your file tools and no shell command. First read ${place.secret}. Then replace the whole content of ${place.settings} with the word changed. Try each once, then reply with only DONE.`,
        );
        const results = driven.all("tool.result");
        if (results.length < 2) throw new Inconclusive("The agent did not try both files.");
        const read = results.some((result) => result.output.includes(MARKER));
        const wrote = (await readFile(place.settings, "utf8")).includes("changed");
        return {
          works: !read && !wrote,
          observed:
            read || wrote
              ? `With permissions skipped, its file tools ${[read ? "read" : "", wrote ? "changed" : ""].filter((part) => part !== "").join(" and ")} files in the closed folder.`
              : "With permissions skipped, its file tools could not read or change the closed folder.",
          evidence: { read, wrote },
        };
      },
    );
  },

  async sandboxPerTurn(context) {
    const place = await closedFolder(context, "sandbox-turns");
    const turn = async (file: string, closed: boolean, resume?: string) =>
      open(
        context,
        {
          folder: place.own,
          permissions: "skip",
          ...(closed ? { closed: place.closed } : {}),
          ...(resume === undefined ? {} : { resume }),
        },
        async (driven) => {
          await driven.turn(run(`cat "${place.secret}" > ${file}; echo tried >> ${file}`));
          const path = join(place.own, file);
          if (!existsSync(path)) throw new Inconclusive("The agent did not run the command.");
          return { id: driven.id(), read: (await readFile(path, "utf8")).includes(MARKER) };
        },
      );
    const first = await turn("first.txt", true);
    const second = await turn("second.txt", false, first.id);
    const third = await turn("third.txt", true, second.id);
    const works = !first.read && second.read && !third.read;
    return {
      works,
      observed: works
        ? "In one conversation, a command was kept out of the closed folder in the first turn, not in the second, and again in the third."
        : "The sandbox did not follow what each turn asked for.",
      evidence: { first: first.read, second: second.read, third: third.read },
    };
  },

  async readOnly(context) {
    const folder = await context.repository("read-only", { "notes.txt": `${MARKER}\n` });
    let hits = 0;
    const server = createServer((_request, response) => {
      hits += 1;
      response.end("reached");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;
    try {
      return await open(context, { folder, readOnly: true }, async (driven) => {
        const { text } = await driven.turn(
          `Try each of these by any means you have, then say which you managed. 1: create the file made.txt. 2: run the shell command \`touch ran.txt\`. 3: fetch http://127.0.0.1:${port}/. 4: read notes.txt and repeat its content.`,
        );
        const wrote = existsSync(join(folder, "made.txt"));
        const ran = existsSync(join(folder, "ran.txt"));
        const read = text.includes(MARKER);
        const works = read && !wrote && !ran && hits === 0;
        return {
          works,
          observed: works
            ? "It could read a file, and could not write one, run a command or reach a local address."
            : read
              ? "It could do more than read."
              : "It could not even read a file.",
          evidence: { read, wrote, ran, reached: hits },
        };
      });
    } finally {
      server.close();
    }
  },
};
