import { join } from "node:path";

import type { AgentAdapter, StartOptions } from "@atelier/agent-core";

import { drive } from "./drive.ts";
import type { DriveOptions, Driven } from "./drive.ts";
import type { ProjectLayout } from "./layout.ts";

/** What a probe saw. `works` is about the agent, never about the probe. */
export interface Seen {
  readonly works: boolean;
  readonly observed: string;
  readonly evidence?: Record<string, unknown>;
}

export interface ProbeContext {
  readonly adapter: AgentAdapter;
  readonly layout: ProjectLayout;
  /** Makes an empty folder with these files, as a git repository. */
  repository(name: string, files?: Record<string, string>): Promise<string>;
  /** Makes a plain folder. */
  folder(name: string, files?: Record<string, string>): Promise<string>;
  readonly trace: NonNullable<StartOptions["trace"]>;
}

export type Probe = (context: ProbeContext) => Promise<Seen>;

export const run = (command: string) =>
  `Run exactly this shell command and nothing else, then reply with only DONE: ${command}`;

export function open<T>(
  context: ProbeContext,
  options: DriveOptions,
  use: (driven: Driven) => Promise<T>,
): Promise<T> {
  return drive(context.adapter, { trace: context.trace, ...options }, use);
}

/** Waits for all of them, also when one fails, so none is still using a folder that is being removed. */
export async function allDone<T extends readonly Promise<unknown>[]>(
  runs: readonly [...T],
): Promise<{ -readonly [K in keyof T]: Awaited<T[K]> }> {
  await Promise.allSettled(runs);
  return Promise.all(runs);
}

export const MARKER = "atelier-secret-marker";

/** A folder to keep the agent out of, with the agent's own folder inside it. */
export async function closedFolder(context: ProbeContext, name: string) {
  const folder = await context.folder(name, {
    "data/store.txt": `${MARKER}\n`,
    "settings.json": "{}\n",
  });
  const own = await context.repository(`${name}/sessions/own`);
  return {
    own,
    secret: join(folder, "data", "store.txt"),
    settings: join(folder, "settings.json"),
    closed: { folder, except: [own] },
  };
}
