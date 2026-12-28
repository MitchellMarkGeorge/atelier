/**
 * Drives the installed Claude Code and answers the questions Atelier's design
 * rests on. Every test spends tokens, so prompts are tiny.
 *
 *   pnpm --filter @atelier/agent-claude probe                 every test
 *   pnpm --filter @atelier/agent-claude probe driving         one group
 *   pnpm --filter @atelier/agent-claude probe driving.resume  one test
 *   pnpm --filter @atelier/agent-claude probe owner           the tests that need a person's own computer
 *
 *   --record        keep each test's session, cleaned, under recordings/
 *   --into <folder> with --record: keep them in this folder
 *   --json <file>   also write the findings to a file
 *   --model <name>  the model tests use (default: haiku)
 *   --keep          leave the temporary folder and its saved sessions in place
 *   --claude <path> the program to drive (default: the claude on the PATH)
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { MINIMUM_VERSION, findProgram } from "../program.ts";
import { accounts } from "./accounts.ts";
import { driving } from "./driving.ts";
import { createContext } from "./harness.ts";
import type { Finding, Probe } from "./harness.ts";
import { safety } from "./safety.ts";
import { saved } from "./saved.ts";
import { survives } from "./survives.ts";

const PROBES: Probe[] = [...driving, ...survives, ...accounts, ...safety, ...saved];

/**
 * The questions a cloud machine cannot answer: a personal sign-in and its
 * limits, the macOS sandbox, and sessions saved by older versions.
 */
const OWNER = [
  "accounts.auth-status",
  "accounts.initialize",
  "accounts.usage",
  "accounts.rate-limit",
  "safety.sandbox.commands",
  "safety.sandbox.file-tools",
  "safety.sandbox.toggle",
  "import.versions",
  "import.open-elsewhere",
];

function print(line: string): void {
  process.stdout.write(`${line}\n`);
}

/**
 * The Agent SDK warns that a permission callback is never called when
 * permissions are skipped. The tests pass one on purpose: a hook that answers
 * "ask" does reach it, which is one of the things being tested.
 */
function quietKnownWarning(): void {
  process.removeAllListeners("warning");
  process.on("warning", (warning) => {
    if ("code" in warning && warning.code === "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED") return;
    process.stderr.write(`${warning.name}: ${warning.message}\n`);
  });
}

async function main(): Promise<number> {
  quietKnownWarning();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      record: { type: "boolean", default: false },
      into: { type: "string" },
      json: { type: "string" },
      model: { type: "string", default: "haiku" },
      claude: { type: "string" },
      list: { type: "boolean", default: false },
      keep: { type: "boolean", default: false },
    },
  });

  const chosen = PROBES.filter(
    (probe) =>
      positionals.length === 0 ||
      positionals.includes(probe.id) ||
      positionals.includes(probe.group) ||
      (positionals.includes("owner") && OWNER.includes(probe.id)),
  );
  if (values.list) {
    for (const probe of chosen) print(`${probe.id}\t${probe.question}`);
    return 0;
  }
  if (chosen.length === 0) {
    print(`No test matches ${positionals.join(", ")}. Use --list to see them.`);
    return 2;
  }

  const program = await findProgram(values.claude);
  if (program === undefined) {
    print("Claude Code was not found. Install it, or pass --claude <path>.");
    return 2;
  }
  print(`Claude Code ${program.version} at ${program.path}`);
  if (!program.supported) {
    print(`This is older than ${MINIMUM_VERSION}, the oldest version Atelier drives.`);
    return 2;
  }

  const context = await createContext({
    program,
    model: values.model,
    recordings: values.record
      ? (values.into ?? fileURLToPath(new URL("../../recordings", import.meta.url)))
      : undefined,
  });

  const findings: Array<Finding & { id: string; question: string; seconds: number }> = [];
  for (const probe of chosen) {
    const started = Date.now();
    let finding: Finding;
    try {
      finding = await probe.run(context);
    } catch (error) {
      // A test that could not finish is not an answer either way.
      finding = {
        answer: "unanswered",
        observed: `The test did not finish: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    const seconds = Math.round((Date.now() - started) / 100) / 10;
    findings.push({ id: probe.id, question: probe.question, seconds, ...finding });
    print("");
    print(`${probe.id}  [${finding.answer}]  ${seconds}s`);
    print(`  ${probe.question}`);
    print(`  ${finding.observed}`);
    if (finding.evidence !== undefined) {
      print(`  ${JSON.stringify(context.clean(finding.evidence))}`);
    }
  }

  if (!values.keep) await context.tidy();

  if (values.json !== undefined) {
    const report = { program: program.version, model: values.model, findings };
    await writeFile(values.json, `${JSON.stringify(context.clean(report), null, 2)}\n`);
  }
  return 0;
}

process.exitCode = await main();
