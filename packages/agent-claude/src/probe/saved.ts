import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { getSessionInfo, getSessionMessages, listSessions } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

import { normalise } from "../normalise.ts";
import type { Context, Probe } from "./harness.ts";

/** What Claude Code keeps about each of its processes that has a session open. */
const OpenSession = z.looseObject({
  pid: z.number(),
  sessionId: z.string(),
  cwd: z.string().optional(),
  kind: z.string().optional(),
  entrypoint: z.string().optional(),
  status: z.string().optional(),
  version: z.string().optional(),
});

/** The sessions Claude Code says are open now, read from its own folder. Nothing is written. */
async function openSessions(): Promise<Array<z.infer<typeof OpenSession>>> {
  const folder = join(process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude"), "sessions");
  if (!existsSync(folder)) return [];
  const found: Array<z.infer<typeof OpenSession>> = [];
  for (const file of await readdir(folder)) {
    if (!file.endsWith(".json")) continue;
    try {
      const parsed = OpenSession.safeParse(JSON.parse(await readFile(join(folder, file), "utf8")));
      if (parsed.success) found.push(parsed.data);
    } catch {
      // A file being written, or one that is not JSON, is not an open session.
    }
  }
  return found;
}

async function savedSession(
  context: Context,
  name: string,
): Promise<{ folder: string; sessionId: string }> {
  const folder = await context.repository(name);
  const live = context.open({ folder });
  await live.turn("Remember this word: plum-42. Reply with only OK.");
  const sessionId = live.sessionId() ?? "";
  await live.close();
  return { folder, sessionId };
}

const read: Probe = {
  id: "import.read",
  group: "import",
  question: "Can Claude Code's saved sessions be read?",
  async run(context) {
    const { folder, sessionId } = await savedSession(context, "saved-read");
    const listed = await listSessions({ dir: folder });
    const info = await getSessionInfo(sessionId, { dir: folder });
    const messages = await getSessionMessages(sessionId, { dir: folder });
    const everywhere = await listSessions();
    const found = listed.find((session) => session.sessionId === sessionId);
    const kinds: Record<string, number> = {};
    for (const message of messages) kinds[message.type] = (kinds[message.type] ?? 0) + 1;
    const good = found !== undefined && info?.cwd === folder && messages.length >= 2;
    return {
      answer: good ? "partly" : "no",
      observed: good
        ? `The Agent SDK listed the session by its folder, without starting Claude Code, and gave its first prompt, its folder, its branch and when it was made and changed. Its messages came back as ${messages.length} entries. Listing with no folder gave every saved session on the machine (${everywhere.length}). Only sessions saved by ${context.program.version} could be read here: older ones have to be read on the owner's computer.`
        : "The saved session was not listed, or its messages could not be read.",
      evidence: {
        listedForFolder: listed.length,
        fields: Object.keys(found ?? {}),
        cwdMatches: info?.cwd === folder,
        firstPrompt: found?.firstPrompt,
        gitBranch: found?.gitBranch,
        messageKinds: kinds,
      },
    };
  },
};

const resumeFolder: Probe = {
  id: "import.resume-folder",
  group: "import",
  question: "Does a saved session have to be resumed in its original folder?",
  async run(context) {
    const { folder, sessionId } = await savedSession(context, "saved-folder");
    const ask = "Which word did I ask you to remember? Reply with only the word, or NONE.";

    const elsewhere = await context.repository("saved-elsewhere");
    const wrong = context.open({
      folder: elsewhere,
      options: { resume: sessionId },
      timeout: 60_000,
    });
    let other: { text: string; failed: boolean };
    try {
      const turn = await wrong.turn(ask);
      other = { text: turn.text, failed: turn.failed };
    } catch (error) {
      other = { text: error instanceof Error ? error.message : "stopped", failed: true };
    }
    await wrong.close();

    const right = context.open({ folder, options: { resume: sessionId } });
    const original = await right.turn(ask);
    await right.close();

    const info = await getSessionInfo(sessionId, { dir: folder });
    const needsFolder = !other.text.includes("plum-42") && original.text.includes("plum-42");
    return {
      answer: original.text.includes("plum-42") ? "yes" : "no",
      observed: needsFolder
        ? "Resumed from another folder, Claude Code did not find the session. Resumed from the folder it was made in, it carried on. The saved session records that folder, so the runner can always start there."
        : original.text.includes("plum-42")
          ? "The session resumed from its original folder, and also from another folder."
          : "The session did not resume even from its original folder.",
      evidence: {
        fromAnotherFolder: other,
        fromOriginalFolder: original.text,
        folderIsRecorded: info?.cwd === folder,
      },
    };
  },
};

const openElsewhere: Probe = {
  id: "import.open-elsewhere",
  group: "import",
  question: "Can a session that is open somewhere else be detected?",
  async run(context) {
    const { folder, sessionId } = await savedSession(context, "saved-open");
    const mine = () =>
      openSessions().then((sessions) =>
        sessions.filter((session) => session.sessionId === sessionId),
      );
    const describe = (sessions: Awaited<ReturnType<typeof openSessions>>) =>
      sessions.map(({ kind, entrypoint, status, version }) => ({
        kind,
        entrypoint,
        status,
        version,
      }));

    // The session open in one process.
    const first = context.open({ folder, options: { resume: sessionId } });
    await first.query.initializationResult();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const whileOpen = await mine();
    // Every session open on this machine, to see how one in a terminal is described.
    // On the owner's computer, open one with `claude` in a terminal before running this.
    const others = (await openSessions()).filter((session) => session.sessionId !== sessionId);

    // While it is open there, carry it on from a second process.
    let second: { text: string; failed: boolean };
    const again = context.open({ folder, options: { resume: sessionId }, timeout: 60_000 });
    try {
      const turn = await again.turn("Reply with only OK.");
      second = { text: turn.text, failed: turn.failed };
    } catch (error) {
      second = { text: error instanceof Error ? error.message : "stopped", failed: true };
    }
    await again.close();
    await first.close();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const afterClose = await mine();

    const listed = whileOpen.length > 0 && afterClose.length === 0;
    const terminals = others.filter((session) => session.entrypoint === "cli");
    return {
      answer: listed ? (terminals.length > 0 ? "yes" : "partly") : "no",
      observed: listed
        ? `While a process had the session open, Claude Code's own list of open sessions (a file per process in its folder) had an entry with the process, the folder and the session id; the entry went when the process closed. Carrying the session on from a second process at the same time ${second.failed ? "was refused" : "was NOT refused, so the runner has to read the list itself before it resumes"}. ${terminals.length > 0 ? `A session open in a terminal was listed too (entry point ${terminals[0]?.entrypoint ?? ""}).` : "A session open in a terminal could not be made here: this machine has never run Claude Code in a terminal, and starting it would change its settings. To be confirmed on the owner's computer."} The list is not documented.`
        : "Nothing in Claude Code's folder showed that the session was open.",
      evidence: {
        whileOpen: describe(whileOpen),
        afterClose: afterClose.length,
        resumedByASecondProcess: second,
        otherOpenSessions: describe(others),
      },
    };
  },
};

/** The version of Claude Code that wrote a saved session, read from the first lines of its file. */
async function versionOf(file: string): Promise<string | undefined> {
  const start = (await readFile(file, "utf8")).split("\n", 40);
  for (const line of start) {
    try {
      const version = z.looseObject({ version: z.string() }).safeParse(JSON.parse(line));
      if (version.success) return version.data.version;
    } catch {
      // Not every line has to be JSON for the file to be a session.
    }
  }
  return undefined;
}

const versions: Probe = {
  id: "import.versions",
  group: "import",
  question: "Can saved sessions from older versions of Claude Code be read?",
  async run() {
    // Reads the sessions already on this computer. Only counts leave this function: no text, no names, no folders.
    const projects = join(
      process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude"),
      "projects",
    );
    if (!existsSync(projects))
      return { answer: "needs-owner", observed: "This computer has no saved sessions." };
    const byVersion = new Map<string, string[]>();
    for (const project of await readdir(projects)) {
      const files = await readdir(join(projects, project)).catch(() => []);
      for (const file of files) {
        if (!file.endsWith(".jsonl")) continue;
        const version =
          (await versionOf(join(projects, project, file)).catch(() => undefined)) ?? "unknown";
        byVersion.set(version, [...(byVersion.get(version) ?? []), file.replace(/\.jsonl$/, "")]);
      }
    }
    const counts: Record<
      string,
      { sessions: number; tried: number; read: number; events: number }
    > = {};
    for (const [version, ids] of byVersion) {
      const count = { sessions: ids.length, tried: 0, read: 0, events: 0 };
      // A few of each version are enough to see whether that version's files can be read.
      for (const id of ids.slice(0, 5)) {
        count.tried += 1;
        const messages = await getSessionMessages(id).catch(() => undefined);
        if (messages === undefined || messages.length === 0) continue;
        count.read += 1;
        count.events += messages.flatMap((message) => normalise(message)).length;
      }
      counts[version] = count;
    }
    const known = Object.keys(counts).filter((version) => version !== "unknown");
    const allRead = Object.values(counts).every((count) => count.read === count.tried);
    return {
      answer: known.length > 1 ? (allRead ? "yes" : "partly") : "needs-owner",
      observed:
        known.length > 1
          ? `Sessions from ${known.length} versions were found (${known.toSorted().join(", ")}). ${allRead ? "Every one tried could be read and turned into events." : "Some could not be read; see the counts."}`
          : `Only sessions from ${known.join(", ") || "no known version"} are on this computer, so older versions have to be checked on the owner's computer.`,
      evidence: { counts },
    };
  },
};

export const saved: Probe[] = [read, versions, resumeFolder, openElsewhere];
