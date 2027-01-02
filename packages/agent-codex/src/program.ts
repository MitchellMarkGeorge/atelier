import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/** The oldest Codex that Atelier drives. It is the only one the adapter has been tried on so far. */
export const MINIMUM_VERSION = "0.180.0";

export interface Program {
  /** The path of the user's own `codex`. */
  readonly path: string;
  readonly version: string;
  /** False when the version is below `MINIMUM_VERSION`. */
  readonly supported: boolean;
}

/** Reads `0.180.0` out of `codex-cli 0.180.0`. */
export function parseVersion(output: string): string | undefined {
  return /\b(\d+\.\d+\.\d+)\b/.exec(output)?.[1];
}

/** Compares two versions of three numbers. Negative when `a` is older. */
export function compareVersions(a: string, b: string): number {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * Finds the user's installed Codex: at `path` when given, otherwise the
 * `codex` on the PATH. Atelier never runs a copy of its own.
 */
export async function findProgram(
  path?: string,
  environment: NodeJS.ProcessEnv = process.env,
): Promise<Program | undefined> {
  const candidate = path ?? "codex";
  try {
    const { stdout } = await run(candidate, ["--version"], { env: environment });
    const version = parseVersion(stdout);
    if (version === undefined) return undefined;
    const resolved = path ?? (await run("which", ["codex"], { env: environment })).stdout.trim();
    return {
      path: resolved,
      version,
      supported: compareVersions(version, MINIMUM_VERSION) >= 0,
    };
  } catch {
    return undefined;
  }
}
