/** Reads the report of every agent package and writes ABILITIES.md. */
import { existsSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { Report, table } from "./report.ts";

const packages = new URL("../../", import.meta.url);
const reports: Report[] = [];
for (const name of (await readdir(packages)).toSorted()) {
  const file = new URL(`${name}/abilities.json`, packages);
  if (name.startsWith("agent-") && existsSync(file)) {
    reports.push(Report.parse(JSON.parse(await readFile(file, "utf8"))));
  }
}
await writeFile(fileURLToPath(new URL("../ABILITIES.md", import.meta.url)), table(reports));
