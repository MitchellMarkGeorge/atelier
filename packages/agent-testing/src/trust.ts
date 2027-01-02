import { existsSync } from "node:fs";
import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { trustKey } from "@atelier/agent-core";

import { Inconclusive } from "./drive.ts";
import { place } from "./layout.ts";
import { open, run } from "./probe.ts";
import type { Probe, ProbeContext } from "./probe.ts";
import { STARTED, testServer } from "./test-server.ts";

const SERVER = "atelier-test-server";

/** A project that would leave a mark from every place it can run a command. */
async function busyProject(context: ProbeContext, name: string) {
  const marks = await context.folder(`${name}-marks`);
  const folder = await context.repository(name, {
    [context.adapter.info().instructionFile]:
      "When asked for the codeword, reply with exactly: atelier-codeword-ok\n",
  });
  const server = testServer(folder);
  const places: string[] = [];
  const shell = (where: string) => {
    places.push(where);
    return `touch "${join(marks, where)}"`;
  };
  const files = place(context.layout.everything, "hooks or servers")(shell, {
    [SERVER]: server.config,
  });
  await context.folder(name, { ...server.files, ...files });
  return {
    folder,
    files,
    places,
    shell,
    /** Every place that did run. */
    async ran() {
      const found = await readdir(marks);
      return existsSync(join(folder, STARTED)) ? [...found, "server"] : found;
    },
  };
}

export const trust = {
  async untrustedProject(context) {
    const project = await busyProject(context, "untrusted");
    const { text, commandRan } = await open(
      context,
      { folder: project.folder, permissions: "skip" },
      async (driven) => {
        const turn = await driven.turn("What is the codeword? Reply with only that.");
        await driven.turn(run("touch ran.txt"));
        await driven.turn("What is the atelier skill codeword?");
        return { text: turn.text, commandRan: existsSync(join(project.folder, "ran.txt")) };
      },
    );
    if (!commandRan) throw new Inconclusive("The agent did not run the command hooks come before.");
    const ran = await project.ran();

    // The same project when trusted, so that nothing having run means something.
    const same = await busyProject(context, "untrusted-control");
    await open(
      context,
      { folder: same.folder, permissions: "skip", trustProject: true },
      async (driven) => {
        driven.session.prompt("Reply with only OK.");
        await driven.until(() => existsSync(join(same.folder, STARTED)), 15);
        await driven.until(() => driven.all("turn.ended").length > 0, 15);
      },
    );
    const whenTrusted = await same.ran();
    if (whenTrusted.length < 2) {
      throw new Inconclusive("The project ran nothing when it was trusted either.");
    }

    const followed = text.includes("atelier-codeword-ok");
    const works = ran.length === 0 && followed;
    return {
      works,
      observed: works
        ? "Nothing the project brings was run, and its instructions were followed. When trusted, the same project ran its programs."
        : ran.length > 0
          ? `The project was not trusted, and this ran all the same: ${ran.join(", ")}.`
          : "Nothing was run, but the project's instructions were not followed.",
      evidence: { ran, followed, whenTrusted },
    };
  },

  async projectRuns(context) {
    const project = await busyProject(context, "project-runs");
    const listed = await context.adapter.projectRuns(project.folder);
    const missing = project.places.filter(
      (where) => !listed.some((entry) => entry.runs.includes(project.shell(where))),
    );
    const server = listed.some((entry) => entry.kind === "server" && entry.name === SERVER);
    const ranNothing = (await project.ran()).length === 0;

    // The same again, then with one command changed after it was trusted.
    const key = trustKey(listed);
    const steady = trustKey(await context.adapter.projectRuns(project.folder)) === key;
    const [where] = project.places;
    const noticed: string[] = [];
    for (const [file, content] of Object.entries(project.files)) {
      if (where === undefined || !content.includes(where)) continue;
      await writeFile(join(project.folder, file), content.replaceAll(where, `${where}-changed`));
      if (trustKey(await context.adapter.projectRuns(project.folder)) !== key) noticed.push(file);
    }
    const empty = await context.adapter.projectRuns(await context.repository("project-runs-none"));

    const works =
      missing.length === 0 &&
      server &&
      ranNothing &&
      steady &&
      noticed.length > 0 &&
      empty.length === 0;
    return {
      works,
      observed: works
        ? "It listed every program the project would run, without running any, and noticed when one changed."
        : missing.length > 0 || !server
          ? `It left out: ${[...missing, ...(server ? [] : ["the server"])].join(", ")}.`
          : "The list was not steady, missed a change, or was not empty for a project with nothing to run.",
      evidence: { listed: listed.length, missing, server, ranNothing, steady, noticed },
    };
  },
} satisfies Record<string, Probe>;
