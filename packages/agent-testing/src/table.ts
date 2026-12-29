/** Reads the report of every agent package and writes ABILITIES.md. */
import { existsSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { Report, table } from "./report.ts";

const packages = new URL("../../", import.meta.url);
const reports: Report[] = [];
for (const name of (await readdir(packages)).toSorted()) {
  const folder = new URL(`${name}/abilities/`, packages);
  if (!name.startsWith("agent-") || !existsSync(folder)) continue;
  for (const file of (await readdir(folder)).toSorted()) {
    reports.push(Report.parse(JSON.parse(await readFile(new URL(file, folder), "utf8"))));
  }
}
await writeFile(fileURLToPath(new URL("../ABILITIES.md", import.meta.url)), table(reports));
