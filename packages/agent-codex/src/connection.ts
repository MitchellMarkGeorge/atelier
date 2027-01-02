import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

import { z } from "zod";

/** One message of the app-server's protocol: JSON-RPC without the version field, one for each line. */
const Incoming = z.looseObject({
  id: z.union([z.number(), z.string()]).optional(),
  method: z.string().optional(),
  params: z.unknown().optional(),
  result: z.unknown().optional(),
  error: z.looseObject({ code: z.number().optional(), message: z.string() }).optional(),
});

/** Codex refused a request. */
export class RequestFailed extends Error {
  readonly method: string;
  readonly code: number | undefined;

  constructor(method: string, message: string, code: number | undefined) {
    super(`${method}: ${message}`);
    this.name = "RequestFailed";
    this.method = method;
    this.code = code;
  }
}

/** The program ended, so nothing more will come. */
export class Ended extends Error {
  constructor(detail: string) {
    super(`Codex stopped. ${detail}`.trim());
    this.name = "Ended";
  }
}

export interface ConnectOptions {
  /** The path of the user's own `codex`. */
  readonly program: string;
  /** What follows `app-server` on its command line. */
  readonly args?: readonly string[];
  readonly environment: Record<string, string>;
  readonly folder?: string;
  /** Receives every message in both directions, for recording. */
  readonly trace?: (message: unknown) => void;
}

export interface Handlers {
  notification(method: string, params: unknown): void;
  /** A request from Codex that waits for `respond` or `refuse` with the same id. */
  request(id: number | string, method: string, params: unknown): void;
  /** Called once, when the program has ended for any reason. */
  ended(detail: string): void;
}

export interface Connection {
  request(method: string, params?: unknown): Promise<unknown>;
  notify(method: string, params?: unknown): void;
  respond(id: number | string, result: unknown): void;
  refuse(id: number | string, message: string): void;
  close(): Promise<void>;
}

const NOT_FOUND = -32601;

/** Starts `codex app-server` and speaks its protocol over standard input and output. */
export function connect(options: ConnectOptions, handlers: Handlers): Connection {
  const child = spawn(options.program, ["app-server", ...(options.args ?? [])], {
    stdio: ["pipe", "pipe", "pipe"],
    env: options.environment,
    ...(options.folder === undefined ? {} : { cwd: options.folder }),
  });
  const waiting = new Map<
    number,
    { method: string; resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();
  const errors: string[] = [];
  let next = 1;
  let over = false;

  const finish = (detail: string): void => {
    if (over) return;
    over = true;
    const reason = `${detail} ${errors.join("").trim().split("\n").slice(-3).join(" ")}`.trim();
    for (const { reject } of waiting.values()) reject(new Ended(reason));
    waiting.clear();
    handlers.ended(reason);
  };

  const send = (message: Record<string, unknown>): void => {
    if (over || !child.stdin.writable) return;
    options.trace?.({ to: "codex", ...message });
    child.stdin.write(`${JSON.stringify(message)}\n`);
  };

  child.stderr.on("data", (text: Buffer) => {
    errors.push(text.toString());
    if (errors.length > 50) errors.shift();
  });
  child.on("error", (error) => finish(error.message));
  child.on("exit", (code) => finish(code === 0 || code === null ? "" : `It ended with ${code}.`));
  // Writing to a program that has just ended must not take this one down with it.
  child.stdin.on("error", () => undefined);

  createInterface({ input: child.stdout }).on("line", (line) => {
    let parsed: z.infer<typeof Incoming>;
    try {
      parsed = Incoming.parse(JSON.parse(line));
    } catch {
      // Commands and hooks sometimes write onto the same output. Such a line is not a message.
      return;
    }
    options.trace?.({ from: "codex", ...parsed });
    const { id, method } = parsed;
    if (method !== undefined && id !== undefined) {
      handlers.request(id, method, parsed.params);
      return;
    }
    if (method !== undefined) {
      handlers.notification(method, parsed.params);
      return;
    }
    // Codex numbers its own requests apart from these, so only an answer is looked up here.
    const asked = typeof id === "number" ? waiting.get(id) : undefined;
    if (asked === undefined || typeof id !== "number") return;
    waiting.delete(id);
    if (parsed.error === undefined) asked.resolve(parsed.result);
    else asked.reject(new RequestFailed(asked.method, parsed.error.message, parsed.error.code));
  });

  return {
    request(method, params) {
      return new Promise((resolve, reject) => {
        if (over) {
          reject(new Ended(""));
          return;
        }
        const id = next;
        next += 1;
        waiting.set(id, { method, resolve, reject });
        send({ method, id, ...(params === undefined ? {} : { params }) });
      });
    },
    notify(method, params) {
      send({ method, ...(params === undefined ? {} : { params }) });
    },
    respond(id, result) {
      send({ id, result });
    },
    refuse(id, message) {
      send({ id, error: { code: NOT_FOUND, message } });
    },
    async close() {
      if (over) return;
      const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
      child.stdin.end();
      child.kill();
      const timer = setTimeout(() => child.kill("SIGKILL"), 2000);
      await exited;
      clearTimeout(timer);
    },
  };
}
