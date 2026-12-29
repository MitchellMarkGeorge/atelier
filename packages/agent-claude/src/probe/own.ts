import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

import type { Probe } from "./harness.ts";

/** Questions no other agent could be asked: they are about features and settings of Claude Code. */

function field(message: unknown, name: string): unknown {
  return z.record(z.string(), z.unknown()).safeParse(message).data?.[name];
}

const rewindFiles: Probe = {
  id: "own.rewind-files",
  group: "own",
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
  group: "own",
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

export const own: Probe[] = [rewindFiles, denyWrite];
