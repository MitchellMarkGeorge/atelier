import { readFile, writeFile } from "node:fs/promises";

import { PLANNED } from "./event.ts";
import { EXAMPLES } from "./fixtures/index.ts";
import { breaksHistory, currentShape } from "./history.ts";
import type { Shape } from "./history.ts";

/** Records what this build writes, unless it can no longer read something older. */
const folder = new URL("../history/", import.meta.url);
const shapeFile = new URL("shape.json", folder);
const eventsFile = new URL("events.jsonl", folder);

const read = (file: URL) => readFile(file, "utf8").catch(() => "");
const older: Shape = JSON.parse((await read(shapeFile)) || "{}");
const newer = currentShape();

const problems = breaksHistory(older, newer);
if (problems.length > 0) {
  process.stderr.write(
    `Events that were saved before could not be read:\n${problems.join("\n")}\n`,
  );
  process.exit(1);
}

const lines = (await read(eventsFile)).split("\n").filter((line) => line !== "");
const known = new Set(lines);
for (const [type, events] of EXAMPLES) {
  if (PLANNED.includes(type)) continue;
  for (const event of events) {
    const line = JSON.stringify(event);
    if (!known.has(line)) lines.push(line);
  }
}
await writeFile(shapeFile, `${JSON.stringify(newer, null, 2)}\n`);
await writeFile(eventsFile, `${lines.join("\n")}\n`);
