import { execFile } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

import { Unsupported } from "@atelier/agent-core";
import type { Ability, AgentAdapter } from "@atelier/agent-core";

import { Inconclusive } from "./drive.ts";
import { NoPlace } from "./layout.ts";
import type { ProjectLayout } from "./layout.ts";
import { PROBES } from "./probes.ts";
import type { ProbeContext } from "./probe.ts";
import { ABILITY_NAMES } from "./report.ts";
import type { Report } from "./report.ts";

const exec = promisify(execFile);

const TRIES = 3;

export interface SuiteOptions {
  readonly adapter: AgentAdapter;
  /** Where this agent keeps a project's skills, hooks and the rest. */
  readonly layout?: ProjectLayout;
  /** The abilities to try. All of them when left out. */
  readonly only?: readonly Ability[];
  /** How many probes run at once. Each has a folder and sessions of its own. */
  readonly atOnce?: number;
  /** Called as each probe finishes. */
  readonly onResult?: (result: Result) => void;
  /** Receives the agent's own messages from each probe, for keeping as a recording. */
  readonly record?: (ability: Ability, messages: unknown[], root: string) => Promise<void>;
  /** Removes what the agent itself saved about the temporary folder. */
  readonly forget?: (root: string) => Promise<void>;
}

export interface Result {
  readonly ability: Ability;
  readonly declared: boolean;
  /** Missing when the probe could not say. */
  readonly works?: boolean;
  readonly observed: string;
  readonly evidence?: Record<string, unknown>;
  readonly seconds: number;
}

async function write(folder: string, files: Record<string, string>): Promise<void> {
  await mkdir(folder, { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(folder, file)), { recursive: true });
    await writeFile(join(folder, file), content);
  }
}

/**
 * Tries an agent's abilities through its adapter. Every one is tried, also
 * those the adapter does not declare, so the result says what is so and not
 * only what is claimed.
 */
export async function tryAbilities(options: SuiteOptions): Promise<Report> {
  const { adapter, only = ABILITY_NAMES, atOnce = 8, layout = {} } = options;
  const declared = adapter.capabilities();
  const info = adapter.info();
  const root = await realpath(await mkdtemp(join(tmpdir(), "atelier-abilities-")));
  const report: Report = {
    agent: info.id,
    program: info.program,
    version: info.version,
    platform: process.platform,
    abilities: {},
  };

  const attempt = async (ability: Ability, time = 1): Promise<Result> => {
    const started = Date.now();
    const messages: unknown[] = [];
    // A second try must not find what the first left behind.
    const at = time === 1 ? root : join(root, `try-${time}`);
    const context: ProbeContext = {
      adapter,
      layout,
      trace: (message) => messages.push(message),
      async folder(name, files = {}) {
        await write(join(at, name), files);
        return join(at, name);
      },
      async repository(name, files = {}) {
        const folder = join(at, name);
        await write(folder, { "README.md": `# ${name}\n`, ...files });
        const git = (...args: string[]) => exec("git", ["-C", folder, ...args]);
        await git("init", "--quiet", "--initial-branch=main");
        await git("add", "--all");
        const author = ["-c", "user.name=Atelier test", "-c", "user.email=test@example.com"];
        await git(...author, "commit", "--quiet", "--message", "Start");
        return folder;
      },
    };
    const base = { ability, declared: declared[ability] };
    const seconds = () => Math.round((Date.now() - started) / 100) / 10;
    try {
      const seen = await PROBES[ability](context);
      if (options.record !== undefined) await options.record(ability, messages, root);
      return { ...base, ...seen, seconds: seconds() };
    } catch (error) {
      if (error instanceof Unsupported) {
        const observed = `The adapter refused: this agent does not support ${error.ability}.`;
        return { ...base, works: false, observed, seconds: seconds() };
      }
      if (error instanceof NoPlace) {
        return { ...base, works: false, observed: error.message, seconds: seconds() };
      }
      // Models do not always do as they are asked. A probe that could not ask its
      // question tries again. One that got an answer never does, whatever it was.
      if (error instanceof Inconclusive && time < TRIES) return attempt(ability, time + 1);
      const reason = error instanceof Error ? error.message : "it failed";
      return { ...base, observed: `The probe could not say: ${reason}`, seconds: seconds() };
    }
  };

  try {
    const queue = [...only];
    const results = new Map<Ability, Result>();
    const worker = async (): Promise<void> => {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        const result = await attempt(next);
        results.set(next, result);
        options.onResult?.(result);
      }
    };
    await Promise.all(Array.from({ length: atOnce }, worker));
    // In the order they are listed, not the order they finished, so a saved report changes little.
    for (const ability of ABILITY_NAMES) {
      const result = results.get(ability);
      if (result === undefined) continue;
      report.abilities[ability] = {
        declared: result.declared,
        ...(result.works === undefined ? {} : { works: result.works }),
        observed: result.observed,
      };
    }
    return report;
  } finally {
    await options.forget?.(root);
    await rm(root, { recursive: true, force: true });
  }
}
