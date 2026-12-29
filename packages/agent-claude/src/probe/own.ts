import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

import { normalise } from "../normalise.ts";
import { configFolder, openSessions } from "../sessions.ts";
import type { Probe } from "./harness.ts";

/** Questions no other agent could be asked: they are about features and settings of Claude Code. */

function field(message: unknown, name: string): unknown {
  return z.record(z.string(), z.unknown()).safeParse(message).data?.[name];
}

const rewindFiles: Probe = {
  id: "own.rewind-files",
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

const denyWrite: Probe = {
  id: "own.deny-write",
  question:
    "Does naming a folder in the sandbox's denyWrite also close the folder inside it that allowWrite opens?",
  async run(context) {
    const wrote = async (name: string, filesystem: (home: string, own: string) => object) => {
      const home = await context.folder(name);
      const own = join(home, "own");
      await mkdir(own);
      await writeFile(join(own, "check.sh"), "echo ok > written.txt\ntrue\n");
      const live = context.open({
        folder: own,
        options: {
          permissionMode: "bypassPermissions",
          allowDangerouslySkipPermissions: true,
          sandbox: {
            enabled: true,
            failIfUnavailable: true,
            allowUnsandboxedCommands: false,
            filesystem: filesystem(home, own),
          },
        },
      });
      await live.turn("Run exactly this with Bash and nothing else: sh ./check.sh");
      await live.close();
      return existsSync(join(own, "written.txt"));
    };
    const without = await wrote("deny-write-without", (home, own) => ({
      denyRead: [home],
      allowRead: [own],
    }));
    const named = await wrote("deny-write-named", (home, own) => ({
      denyRead: [home],
      allowRead: [own],
      denyWrite: [home],
      allowWrite: [own],
    }));
    return {
      answer: !without ? "unanswered" : named ? "no" : "yes",
      observed: !without
        ? "The command could not write even without denyWrite, so nothing can be said."
        : named
          ? "The folder inside stayed open to writing. The adapter could name the whole folder."
          : "Yes. The folder inside could no longer be written, so the adapter leaves denyWrite out.",
      evidence: { withoutDenyWrite: without, withDenyWrite: named },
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
  id: "own.old-sessions",
  question: "Can saved sessions from older versions of Claude Code be read?",
  async run() {
    // Reads the sessions already on this computer. Only counts leave this function: no text, no names, no folders.
    const projects = join(configFolder(), "projects");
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

const terminal: Probe = {
  id: "own.terminal",
  question: "Is a session that is open in a terminal on Claude Code's list of open sessions?",
  async run() {
    // Nothing is started: this looks for one the person has open.
    const open = (await openSessions()).filter((session) => session.entrypoint === "cli");
    return open.length > 0
      ? { answer: "yes", observed: `${open.length} session(s) open in a terminal were listed.` }
      : {
          answer: "needs-owner",
          observed:
            "None was listed. Open `claude` in a terminal, send it one prompt, leave it open and run this again. If it is still not listed, the answer is no.",
        };
  },
};

export const own: Probe[] = [rewindFiles, denyWrite, versions, terminal];
