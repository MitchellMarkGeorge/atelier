import { realpath } from "node:fs/promises";
import { Socket } from "node:net";
import { parseArgs } from "node:util";

import { claudeAdapter, findProgram } from "@atelier/agent-claude";
import { RequestError } from "@atelier/protocol";
import type { RunnerStart } from "@atelier/protocol";
import { makeLayout, startRunner } from "@atelier/runner";
import { serveRunner } from "@atelier/runner-server";
import { DatabaseTooNew, FolderInUse, lockFolder, sqliteStore } from "@atelier/store-sqlite";

import { PIPE } from "./pipe.ts";
import { startRules } from "./rules.ts";

/**
 * The runner as a program. It chooses the store and the agents, and runs for
 * as long as the program that started it holds the other end of the pipe.
 *
 * Nothing secret is in its arguments or its environment, because every program
 * of this user can read those.
 */
const { values } = parseArgs({
  options: {
    /** Atelier's own folder. */
    folder: { type: "string" },
    /** A page that may ask, such as `atelier://app`. */
    origin: { type: "string", multiple: true, default: [] },
    /** The person's own Claude Code, when it is not on the PATH. */
    claude: { type: "string" },
    model: { type: "string" },
  },
});

const log = (line: string): void => void process.stderr.write(`${line}\n`);

/** What to close, newest first. */
const closing: Array<() => void | Promise<void>> = [];
let stopped: Promise<void> | undefined;

function stop(): Promise<void> {
  stopped ??= (async () => {
    for (const close of closing.toReversed()) {
      try {
        await close();
      } catch (error) {
        log(`Something did not close: ${String(error)}`);
      }
    }
  })();
  return stopped;
}

function problem(error: unknown): RequestError {
  if (error instanceof RequestError) return error;
  if (error instanceof FolderInUse) return new RequestError("already-running");
  if (error instanceof DatabaseTooNew) return new RequestError("data-too-new");
  return new RequestError("internal", error instanceof Error ? error.message : String(error));
}

async function start(folder: string): Promise<RunnerStart> {
  const made = await makeLayout(folder);
  // The sandbox compares real paths, and a home folder can be behind a link.
  const layout = await makeLayout(await realpath(made.root));
  const lock = lockFolder(layout.data);
  closing.push(() => {
    lock.release();
  });
  const store = sqliteStore(layout.database);
  closing.push(() => store.close());

  const claude = await findProgram(values.claude);
  if (claude?.supported !== true) log("There is no Claude Code that Atelier can use.");
  const model = values.model === undefined ? {} : { model: values.model };
  const agents = claude?.supported === true ? [claudeAdapter({ program: claude, ...model })] : [];

  const runner = await startRunner({ store, agents, rules: startRules(layout), log });
  closing.push(() => runner.stop());
  const server = await serveRunner({ runner, origins: values.origin, log });
  closing.push(() => server.close());
  return { state: "ready", port: server.port, secret: server.secret };
}

function end(): void {
  void stop().then(() => process.exit(0));
}

async function run(): Promise<void> {
  const parent = new Socket({ fd: PIPE });
  const tell = (message: RunnerStart) =>
    new Promise<void>((resolve) => {
      parent.write(`${JSON.stringify(message)}\n`, () => {
        resolve();
      });
    });
  // The app that started this is gone, so nobody can use it any more.
  parent.on("end", end).on("error", end).resume();
  process.on("SIGTERM", end).on("SIGINT", end);
  try {
    if (values.folder === undefined) throw new RequestError("bad-request", "Say which --folder.");
    await tell(await start(values.folder));
  } catch (error) {
    await tell({ state: "failed", error: problem(error).info() });
    await stop();
    process.exit(1);
  }
}

await run();
