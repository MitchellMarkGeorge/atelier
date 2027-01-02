import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { ABILITIES } from "@atelier/agent-core";

import { ABILITY_NAMES, mismatches } from "./report.ts";
import { tryAbilities } from "./suite.ts";
import type { SuiteOptions } from "./suite.ts";

function print(line: string): void {
  process.stdout.write(`${line}\n`);
}

export interface CliOptions extends Pick<SuiteOptions, "adapter" | "layout" | "record" | "forget"> {
  /** The folder where `--save` keeps a report for each system. */
  readonly reports: string;
}

/**
 * The command every agent package gives its probes:
 *
 *   abilities                every ability
 *   abilities resume fork    these only
 *   --list                   what there is to try, without trying it
 *   --save                   keep the report for this system beside the adapter (all abilities only)
 *   --record                 keep the agent's messages as recordings
 *
 * Returns 1 when an ability is not what the adapter declares.
 */
export async function abilitiesCli(options: CliOptions): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      list: { type: "boolean", default: false },
      save: { type: "boolean", default: false },
      record: { type: "boolean", default: false },
    },
  });
  const unknown = positionals.filter((name) => !ABILITY_NAMES.some((ability) => ability === name));
  if (unknown.length > 0) {
    print(`No ability is called ${unknown.join(", ")}. Use --list to see them.`);
    return 2;
  }
  const only = ABILITY_NAMES.filter(
    (ability) => positionals.length === 0 || positionals.includes(ability),
  );
  if (values.list) {
    for (const ability of only) print(`${ability}\t${ABILITIES[ability]}`);
    return 0;
  }
  if (values.save && positionals.length > 0) {
    print("--save keeps a whole report, so it cannot be used with chosen abilities.");
    return 2;
  }

  const { program, version } = options.adapter.info();
  print(`${program} ${version}`);
  const report = await tryAbilities({
    adapter: options.adapter,
    only,
    ...(options.layout === undefined ? {} : { layout: options.layout }),
    ...(options.forget === undefined ? {} : { forget: options.forget }),
    ...(values.record && options.record !== undefined ? { record: options.record } : {}),
    onResult(result) {
      const answer = result.works === undefined ? "not known" : result.works ? "yes" : "no";
      print(`\n${result.ability}  [${answer}]  ${result.seconds}s\n  ${result.observed}`);
      if (result.evidence !== undefined) print(`  ${JSON.stringify(result.evidence)}`);
    },
  });
  if (values.save) {
    await mkdir(options.reports, { recursive: true });
    const file = join(options.reports, `${report.platform}.json`);
    await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
  }

  const wrong = mismatches(report);
  print("");
  for (const line of wrong) print(line);
  if (wrong.length === 0) print("Everything tried is what the adapter declares.");
  return wrong.length === 0 ? 0 : 1;
}
