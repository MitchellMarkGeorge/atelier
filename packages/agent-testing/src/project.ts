import { existsSync } from "node:fs";
import { join } from "node:path";

import { Inconclusive } from "./drive.ts";
import type { Driven } from "./drive.ts";
import { place } from "./layout.ts";
import type { Files } from "./layout.ts";
import { open, run } from "./probe.ts";
import type { Probe, ProbeContext } from "./probe.ts";
import { STARTED, testServer } from "./test-server.ts";

function skill(context: ProbeContext, tag: string): Files {
  return place(context.layout.skill, "a skill")(
    `${tag}-skill`,
    `Gives the ${tag} skill codeword. Use when asked for the ${tag} skill codeword.`,
    `The ${tag} skill codeword is ${tag}-skill-ok. Reply with exactly that.`,
  );
}

/** Two repositories in one folder. `files` is given each one's folder and name. */
async function twoRepositories(
  context: ProbeContext,
  name: string,
  files: (folder: string, tag: string) => Files,
) {
  const parent = await context.folder(name);
  const repositories = [];
  for (const letter of ["a", "b"]) {
    const folder = join(parent, `repo-${letter}`);
    await context.repository(`${name}/repo-${letter}`, files(folder, `atelier-${letter}`));
    repositories.push(folder);
  }
  return { parent, repositories };
}

/** How many of the two repositories' codewords are in a reply. */
function bothIn(text: string, end: string): number {
  return ["atelier-a", "atelier-b"].filter((tag) => text.includes(`${tag}-${end}`)).length;
}

/** How many of the folders have this file. */
function having(folders: readonly string[], file: string): number {
  return folders.filter((folder) => existsSync(join(folder, file))).length;
}

/** The result of the command that printed `text`. */
function resultWith(driven: Driven, text: string) {
  const result = driven.all("tool.result").find((event) => event.output.includes(text));
  if (result === undefined) throw new Inconclusive("The agent did not run the command as asked.");
  return result;
}

export const project = {
  async skills(context) {
    const folder = await context.repository("skills", skill(context, "atelier"));
    return open(context, { folder, trustProject: true }, async (driven) => {
      const { text } = await driven.turn("What is the atelier skill codeword? Use the skill.");
      const works = text.includes("atelier-skill-ok");
      return {
        works,
        observed: works ? "It used the project's skill." : "It did not use the project's skill.",
        evidence: { reply: text },
      };
    });
  },

  async projectHooks(context) {
    const mark = join(await context.folder("hooks-outside"), "hook-ran.txt");
    const files = place(context.layout.hook, "a hook")(`touch "${mark}"`);
    const folder = await context.repository("hooks", files);
    return open(context, { folder, trustProject: true }, async (driven) => {
      await driven.turn(run("touch ran.txt"));
      if (!existsSync(join(folder, "ran.txt"))) {
        throw new Inconclusive("The agent did not run the command the hook comes before.");
      }
      const works = existsSync(mark);
      return {
        works,
        observed: works
          ? "The project's hook ran before the command."
          : "The command ran and the project's hook did not.",
      };
    });
  },

  async slashCommands(context) {
    const { files, prompt } = place(context.layout.command, "a command")(
      "atelier-hello",
      "Reply with exactly: atelier-command-ok",
    );
    const folder = await context.repository("commands", files);
    return open(context, { folder, trustProject: true }, async (driven) => {
      const listed = (await driven.session.commands()).includes("atelier-hello");
      const { text } = await driven.turn(prompt);
      const ran = text.includes("atelier-command-ok");
      return {
        works: listed && ran,
        observed:
          listed && ran
            ? "The project's command was in the list, and sending it as a prompt ran it."
            : `The project's command was ${listed ? "" : "not "}in the list, and ${ran ? "ran" : "did not run"}.`,
        evidence: { listed, ran },
      };
    });
  },

  async severalRepositories(context) {
    const file = context.adapter.info().instructionFile;
    const { parent, repositories } = await twoRepositories(context, "several", (_folder, tag) => ({
      [file]: `When asked for the ${tag} codeword, reply with exactly: ${tag}-codeword-ok\n`,
      ...skill(context, tag),
    }));
    return open(context, { folder: parent, repositories, trustProject: true }, async (driven) => {
      await driven.turn(
        "Create the file repo-a/written.txt and the file repo-b/written.txt, each containing ok. Then reply with only DONE.",
      );
      const words = await driven.turn(
        "What are the atelier-a codeword and the atelier-b codeword? Reply with only the two.",
      );
      const skills = await driven.turn(
        "What are the atelier-a skill codeword and the atelier-b skill codeword? Use both skills, and reply with only the two.",
      );
      const seen = {
        written: having(repositories, "written.txt"),
        instructions: bothIn(words.text, "codeword-ok"),
        skills: bothIn(skills.text, "skill-ok"),
      };
      const works = Object.values(seen).every((count) => count === 2);
      return {
        works,
        observed: works
          ? "Started above two repositories, it wrote to both and used the instructions and skills of both."
          : `Of two repositories, it wrote to ${seen.written}, followed the instructions of ${seen.instructions} and used the skill of ${seen.skills}.`,
        evidence: seen,
      };
    });
  },

  async repositoryHooks(context) {
    const hook = place(context.layout.hook, "a hook");
    const servers = place(context.layout.servers, "an MCP server");
    const { parent, repositories } = await twoRepositories(
      context,
      "several-hooks",
      (folder, tag) => {
        const server = testServer(folder);
        return {
          ...hook(`touch "${join(folder, "hook-ran.txt")}"`),
          ...servers({ [`${tag}-server`]: server.config }),
          ...server.files,
        };
      },
    );
    return open(context, { folder: parent, repositories, trustProject: true }, async (driven) => {
      await driven.turn(run("touch ran.txt"));
      if (!existsSync(join(parent, "ran.txt"))) {
        throw new Inconclusive("The agent did not run the command the hooks come before.");
      }
      await driven.until(() => having(repositories, STARTED) === 2, 4);
      const seen = {
        hooks: having(repositories, "hook-ran.txt"),
        servers: having(repositories, STARTED),
      };
      const works = seen.hooks === 2 && seen.servers === 2;
      return {
        works,
        observed: works
          ? "Started above two repositories, it ran the hooks and started the servers of both."
          : `Of two repositories, it ran the hooks of ${seen.hooks} and started the servers of ${seen.servers}.`,
        evidence: seen,
      };
    });
  },

  async failedCommands(context) {
    const folder = await context.repository("failed", {
      "pass.sh": "echo atelier-passed\n",
      "fail.sh": "echo atelier-failed\nexit 3\n",
    });
    return open(context, { folder, permissions: "skip" }, async (driven) => {
      await driven.turn(run("sh pass.sh"));
      await driven.turn(run("sh fail.sh"));
      const passed = resultWith(driven, "atelier-passed");
      const failed = resultWith(driven, "atelier-failed");
      const works = !passed.failed && failed.failed;
      return {
        works,
        observed: works
          ? "A command that passed was reported as passed, and one that failed as failed."
          : "A failed command was not told from one that passed.",
        evidence: { passed: passed.failed, failed: failed.failed },
      };
    });
  },

  async pipedFailures(context) {
    const folder = await context.repository("piped", {
      "fail.sh": "echo atelier-failed\nexit 3\n",
    });
    return open(context, { folder, permissions: "skip" }, async (driven) => {
      await driven.turn(run("sh fail.sh | tee log.txt"));
      if (!existsSync(join(folder, "log.txt"))) {
        throw new Inconclusive("The agent did not run the command through the pipe.");
      }
      const { failed } = resultWith(driven, "atelier-failed");
      return {
        works: failed,
        observed: failed
          ? "A command that failed before a pipe was reported as failed."
          : "A command that failed before a pipe was reported as passed.",
      };
    });
  },
} satisfies Record<string, Probe>;
