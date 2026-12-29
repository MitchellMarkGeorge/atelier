/** Tries what Claude Code can do, with the probes every agent shares. It spends tokens. */
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { abilitiesCli } from "@atelier/agent-testing";

import { claudeAdapter } from "../adapter.ts";
import { ROOT } from "../environment.ts";
import { normaliser } from "../normalise.ts";
import { findProgram } from "../program.ts";
import { SDK_VERSION, writeRecording } from "../recording.ts";
import { joinPieces, machineScrubber } from "../scrub.ts";
import { forgetSessions } from "../sessions.ts";
import { layout } from "./layout.ts";
import { quietKnownWarning } from "./warning.ts";

const recordings = fileURLToPath(new URL("../../recordings/", import.meta.url));

quietKnownWarning();
const program = await findProgram();
if (program?.supported !== true) {
  process.stderr.write("A supported Claude Code was not found on the PATH.\n");
  process.exitCode = 2;
} else {
  process.exitCode = await abilitiesCli({
    adapter: claudeAdapter({ program, model: "haiku", environment: ROOT }),
    layout,
    report: fileURLToPath(new URL("../../abilities.json", import.meta.url)),
    forget: forgetSessions,
    async record(ability, messages, root) {
      const toEvents = normaliser();
      // Some probes send no prompt, and leave nothing worth replaying.
      if (messages.flatMap((message) => toEvents(message)).length === 0) return;
      await mkdir(recordings, { recursive: true });
      const clean = machineScrubber(root);
      await writeRecording(`${recordings}ability-${ability}.jsonl`, {
        recording: 1,
        name: `ability-${ability}`,
        program: program.version,
        sdk: SDK_VERSION,
        messages: joinPieces(messages).map((message) => clean(message)),
      });
    },
  });
}
