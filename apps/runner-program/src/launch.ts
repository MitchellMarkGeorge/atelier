import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { Duplex } from "node:stream";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { RequestError, RunnerStart, isErrorCode } from "@atelier/protocol";

import { PIPE } from "./pipe.ts";

export interface LaunchOptions {
  /** Atelier's own folder. */
  readonly folder: string;
  /** The pages that may ask, such as `atelier://app`. */
  readonly origins: readonly string[];
  /** The person's own Claude Code, when it is not on the PATH. */
  readonly claude?: string;
  readonly model?: string;
  /** Receives the runner's log, a piece at a time. */
  readonly log?: (text: string) => void;
}

export interface LaunchedRunner {
  readonly process: ChildProcess;
  readonly port: number;
  readonly secret: string;
  /** Closes the pipe, which asks the runner to stop, and waits until it has. */
  stop(): Promise<void>;
}

/** Starts a runner as a process of its own and waits until it can be asked things. */
export async function launchRunner(options: LaunchOptions): Promise<LaunchedRunner> {
  const main = fileURLToPath(new URL("main.ts", import.meta.url));
  const child = spawn(
    process.execPath,
    [
      main,
      `--folder=${options.folder}`,
      ...options.origins.map((origin) => `--origin=${origin}`),
      ...(options.claude === undefined ? [] : [`--claude=${options.claude}`]),
      ...(options.model === undefined ? [] : [`--model=${options.model}`]),
    ],
    { stdio: ["ignore", "ignore", "pipe", "pipe"] },
  );
  child.stderr?.setEncoding("utf8").on("data", (text: string) => options.log?.(text));
  const exited = new Promise<void>((resolve) => {
    child.once("exit", () => {
      resolve();
    });
    child.once("error", () => {
      resolve();
    });
  });
  const pipe = child.stdio[PIPE];
  if (!(pipe instanceof Duplex)) throw new Error("There is no pipe to the runner.");
  // A runner that dies takes its end of the pipe with it. `exited` says so.
  pipe.on("error", () => undefined);

  const first = new Promise<string>((resolve) => {
    createInterface({ input: pipe }).once("line", resolve);
  });
  const line = await Promise.race([first, exited.then(() => undefined)]);
  if (line === undefined) throw new RequestError("internal", "The runner stopped as it started.");
  const start = RunnerStart.parse(JSON.parse(line));
  if (start.state === "failed") {
    await exited;
    const { code, message } = start.error;
    throw new RequestError(isErrorCode(code) ? code : "internal", message);
  }
  return {
    process: child,
    port: start.port,
    secret: start.secret,
    stop: async () => {
      pipe.end();
      await exited;
    },
  };
}
