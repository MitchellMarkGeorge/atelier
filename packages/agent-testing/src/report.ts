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

/**
 * What one agent can do, as tried on the real program. Kept beside its adapter,
 * one file for each system: `abilities/linux.json`.
 */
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

const SYSTEMS: Readonly<Record<string, string>> = { darwin: "macOS", linux: "Linux" };

function column(report: Report): string {
  return `${report.program}, ${SYSTEMS[report.platform] ?? report.platform}`;
}

/** One row for each ability and one column for each agent and system. */
export function table(reports: readonly Report[]): string {
  const rows = [
    ["Ability", ...reports.map(column)],
    ["---", ...reports.map(() => "---")],
    ...ABILITY_NAMES.map((ability) => [
      ABILITIES[ability],
      ...reports.map((report) => cell(report.abilities[ability])),
    ]),
  ];
  const limits = reports.map((report) =>
    ABILITY_NAMES.flatMap((ability) => {
      const line = report.abilities[ability];
      return line === undefined || line.works === true ? [] : [`${ability}: ${line.observed}`];
    }),
  );
  // The same limit on several systems is said once.
  const missing = [...new Set(limits.flat())].map((limit) => {
    const where = reports.filter((_report, index) => limits[index]?.includes(limit));
    return `- ${where.map(column).join("; ")}. ${limit}`;
  });
  return [
    "# What each agent can do",
    "",
    "Made by `pnpm abilities:table` from the `abilities` folder of each agent package. Do not edit it by hand.",
    "",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    ...reports.map((report) => `- ${column(report)}: tried at version ${report.version}.`),
    ...(missing.length === 0 ? [] : ["", "## What is missing", "", ...missing]),
    "",
  ].join("\n");
}
