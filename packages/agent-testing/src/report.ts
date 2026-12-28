import { ABILITIES } from "@atelier/agent-core";
import type { Ability } from "@atelier/agent-core";
import { z } from "zod";

export const ABILITY_NAMES = Object.keys(ABILITIES).filter(
  (name): name is Ability => name in ABILITIES,
);

/** What was seen of one ability. `works` is missing when the probe could not say. */
const Line = z.object({
  declared: z.boolean(),
  works: z.boolean().optional(),
  observed: z.string(),
});

/** What one agent can do, as tried on the real program. Kept as `abilities.json` beside its adapter. */
export const Report = z.object({
  agent: z.string().min(1),
  program: z.string().min(1),
  version: z.string().min(1),
  /** The system it was tried on. A sandbox, above all, differs between them. */
  platform: z.string().min(1),
  abilities: z.partialRecord(z.enum(ABILITY_NAMES), Line),
});

export type Report = z.infer<typeof Report>;

/** The abilities that were tried and are not what the adapter says. */
export function mismatches(report: Report): string[] {
  return Object.entries(report.abilities).flatMap(([ability, line]) =>
    line.works === undefined || line.works === line.declared
      ? []
      : [
          line.declared
            ? `${ability} is declared and does not work`
            : `${ability} works and is not declared`,
        ],
  );
}

function cell(line: z.infer<typeof Line> | undefined): string {
  if (line?.works === undefined) return "not known";
  return line.works ? "yes" : "no";
}

/** One row for each ability and one column for each agent. */
export function table(reports: readonly Report[]): string {
  const rows = [
    ["Ability", ...reports.map((report) => report.program)],
    ["---", ...reports.map(() => "---")],
    ...ABILITY_NAMES.map((ability) => [
      ABILITIES[ability],
      ...reports.map((report) => cell(report.abilities[ability])),
    ]),
  ];
  const limits = reports.flatMap((report) =>
    ABILITY_NAMES.flatMap((ability) => {
      const line = report.abilities[ability];
      return line === undefined || line.works === true
        ? []
        : [`- ${report.program}, ${ability}: ${line.observed}`];
    }),
  );
  return [
    "# What each agent can do",
    "",
    "Made by `pnpm abilities:table` from the `abilities.json` of each agent package. Do not edit it by hand.",
    "",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    ...reports.map(
      (report) => `${report.program} was tried at version ${report.version} on ${report.platform}.`,
    ),
    ...(limits.length === 0 ? [] : ["", "## What is missing", "", ...limits]),
    "",
  ].join("\n");
}
