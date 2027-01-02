/**
 * Tries what Codex can do, with the probes every agent shares. It runs the
 * person's own installed Codex on their own sign-in, and spends their plan or
 * their key.
 */
import { fileURLToPath } from "node:url";

import { abilitiesCli } from "@atelier/agent-testing";

import { codexAdapter } from "../adapter.ts";
import { MINIMUM_VERSION, findProgram } from "../program.ts";

const program = await findProgram();
if (program?.supported !== true) {
  process.stderr.write(`Codex ${MINIMUM_VERSION} or newer was not found on the PATH.\n`);
  process.exitCode = 2;
} else {
  process.exitCode = await abilitiesCli({
    adapter: codexAdapter({ program }),
    // A project's own skills, commands, hooks and servers are not handled yet, so there is no layout.
    reports: fileURLToPath(new URL("../../abilities/", import.meta.url)),
  });
}
