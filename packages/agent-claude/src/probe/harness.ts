import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { homedir, hostname, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

import { query } from "@anthropic-ai/claude-agent-sdk";
import type {
  CanUseTool,
  Options,
  PermissionResult,
  Query,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@atelier/protocol";
import { z } from "zod";

import { agentEnvironment } from "../environment.ts";
import { normaliser } from "../normalise.ts";
import type { Program } from "../program.ts";
import { writeRecording } from "../recording.ts";
import { joinPieces, scrubber } from "../scrub.ts";

const run = promisify(execFile);

/** The version of the Agent SDK in the catalog. Written into each recording. */
export const SDK_VERSION = "0.3.358";

/**
 * Claude Code refuses to skip permissions for the root user unless it is told
 * it is inside a container. Test machines in the cloud run as root; a person's
 * computer does not, and there this adds nothing.
 */
const ROOT: Record<string, string> = process.getuid?.() === 0 ? { IS_SANDBOX: "1" } : {};

/** `unanswered` means the test itself could not run; it says nothing about Claude Code. */
export type Answer = "yes" | "no" | "partly" | "needs-owner" | "unanswered";

export interface Finding {
  readonly answer: Answer;
  /** What Claude Code did, in a sentence or two. */
  readonly observed: string;
  /** The values the answer rests on. */
  readonly evidence?: Record<string, unknown>;
}

export interface Probe {
  readonly id: string;
  readonly group: "driving" | "survives" | "accounts" | "safety" | "import";
  /** The question, as the plan asks it. */
  readonly question: string;
  run(context: Context): Promise<Finding>;
}

/** A permission request as the test saw it. */
export interface Asked {
  readonly tool: string;
  readonly input: Record<string, unknown>;
  readonly toolCallId: string | undefined;
  readonly subagentId: string | undefined;
  readonly title: string | undefined;
  readonly at: number;
}

export interface Turn {
  /** Claude Code's messages for this turn, ending with its result. */
  readonly messages: unknown[];
  readonly events: AgentEvent[];
  /** The text of the result message. */
  readonly text: string;
  readonly failed: boolean;
}

export interface Live {
  readonly query: Query;
  /** Every message since the session opened. */
  readonly messages: unknown[];
  /** Every permission request since the session opened. */
  readonly asked: Asked[];
  /** What Claude Code wrote to its error output. */
  readonly errors: string[];
  sessionId(): string | undefined;
  /** Sends a prompt and waits for the turn to end. */
  turn(prompt: string): Promise<Turn>;
  /** Sends a prompt without waiting. */
  send(prompt: string): void;
  /** Waits for the next turn to end. */
  result(): Promise<Turn>;
  close(): Promise<void>;
}

export interface OpenOptions {
  readonly folder: string;
  /** Answers each permission request. The default allows everything. */
  readonly permission?: (asked: Asked) => Promise<PermissionResult>;
  /** Added to, and overriding, the options every test uses. */
  readonly options?: Partial<Options>;
  /** Added to the environment Claude Code is started with. */
  readonly environment?: Record<string, string>;
  /** How long one turn may take, in milliseconds. */
  readonly timeout?: number;
}

export interface Context {
  readonly program: Program;
  /** The small model tests use unless they need another. */
  readonly model: string;
  /** Makes an empty git repository in a temporary folder and returns its path. */
  repository(name: string, files?: Record<string, string>): Promise<string>;
  /** Makes a temporary folder that is not a repository. */
  folder(name: string): Promise<string>;
  open(options: OpenOptions): Live;
  /** Cleans a session and keeps it under `recordings/`, when recording is on. */
  record(name: string, messages: unknown[]): Promise<void>;
  /** Runs a program and returns what it printed, whether or not it failed. */
  exec(
    command: string,
    args: string[],
    options?: { cwd?: string; env?: Record<string, string> },
  ): Promise<{ stdout: string; stderr: string; code: number }>;
  /** Cleans a value the way a recording is cleaned, for evidence that is printed. */
  clean(value: unknown): unknown;
  /**
   * Removes what the tests left behind: the temporary folder, and the sessions
   * Claude Code saved for the folders inside it. Nothing else is touched.
   */
  tidy(): Promise<void>;
}

/** The message that ends a turn. */
const ResultMessage = z.looseObject({
  type: z.literal("result"),
  subtype: z.string().optional(),
  result: z.string().optional(),
  is_error: z.boolean().optional(),
});

function sessionIdOf(message: unknown): string | undefined {
  if (typeof message === "object" && message !== null && "session_id" in message) {
    return typeof message.session_id === "string" ? message.session_id : undefined;
  }
  return undefined;
}

/** A queue that can be read as an async stream, for sending prompts one at a time. */
function channel<T>(): { push(value: T): void; end(): void; stream: AsyncIterable<T> } {
  const waiting: T[] = [];
  let wake: (() => void) | undefined;
  let ended = false;
  return {
    push(value) {
      waiting.push(value);
      wake?.();
    },
    end() {
      ended = true;
      wake?.();
    },
    stream: {
      async *[Symbol.asyncIterator]() {
        for (;;) {
          const next = waiting.shift();
          if (next !== undefined) {
            yield next;
          } else if (ended) {
            return;
          } else {
            await new Promise<void>((resolve) => {
              wake = resolve;
            });
            wake = undefined;
          }
        }
      },
    },
  };
}

/** What Node reports when a program it ran failed. */
const Failure = z.looseObject({
  stdout: z.string().optional(),
  stderr: z.string().optional(),
  code: z.number().optional(),
});

function describe(error: unknown): string {
  return error instanceof Error ? error.message : JSON.stringify(error);
}

const exec: Context["exec"] = async (command, args, options = {}) => {
  try {
    const { stdout, stderr } = await run(command, args, {
      cwd: options.cwd,
      env: agentEnvironment(process.env, options.env),
    });
    return { stdout, stderr, code: 0 };
  } catch (error) {
    const failure = Failure.safeParse(error);
    return {
      stdout: failure.data?.stdout ?? "",
      stderr: failure.data?.stderr ?? describe(error),
      code: failure.data?.code ?? 1,
    };
  }
};

export async function createContext(input: {
  program: Program;
  model: string;
  recordings: string | undefined;
}): Promise<Context> {
  // The real path, because Claude Code reports folders with links resolved.
  const root = await realpath(await mkdtemp(join(tmpdir(), "atelier-probe-")));
  const clean = scrubber({
    folders: [
      [root, "/work"],
      // Claude Code names a project's own folder after its path, with dashes for the separators.
      [root.replaceAll(/[^A-Za-z0-9]/g, "-"), "-work"],
      [homedir(), "/home/user"],
    ],
    secrets: [hostname()],
  });

  const folder: Context["folder"] = async (name) => {
    const path = join(root, name);
    await mkdir(path, { recursive: true });
    return path;
  };

  const open: Context["open"] = (options) => {
    const prompts = channel<SDKUserMessage>();
    const messages: unknown[] = [];
    const asked: Asked[] = [];
    const errors: string[] = [];
    const turns: Turn[] = [];
    const waiters: Array<{ resolve: (turn: Turn) => void; reject: (error: Error) => void }> = [];
    let ended = false;
    let current: unknown[] = [];
    const toEvents = normaliser();
    let failure: unknown;

    const canUseTool: CanUseTool = async (tool, toolInput, details) => {
      const request: Asked = {
        tool,
        input: toolInput,
        toolCallId: details.toolUseID,
        subagentId: details.agentID,
        title: details.title,
        at: Date.now(),
      };
      asked.push(request);
      if (options.permission !== undefined) return options.permission(request);
      return { behavior: "allow", updatedInput: toolInput };
    };

    const live = query({
      prompt: prompts.stream,
      options: {
        cwd: options.folder,
        pathToClaudeCodeExecutable: input.program.path,
        env: agentEnvironment(process.env, { ...ROOT, ...options.environment }),
        model: input.model,
        // The user's own settings, the project's and the folder's, as in a terminal.
        settingSources: ["user", "project", "local"],
        // Settings go to Claude Code over its input, not on its command line, where other users could read them.
        settingsDelivery: "initialize",
        thinking: { type: "adaptive", display: "summarized" },
        includePartialMessages: true,
        permissionMode: "default",
        canUseTool,
        stderr: (text) => errors.push(text),
        ...options.options,
      },
    });

    const stopped = (): Error =>
      new Error(
        `Claude Code stopped before the turn ended. ${failure === undefined ? "" : describe(failure)} ${errors.join(" ")}`.trim(),
      );

    const pump = (async () => {
      try {
        for await (const message of live) {
          messages.push(message);
          current.push(message);
          const ending = ResultMessage.safeParse(message);
          if (ending.success) {
            const turn: Turn = {
              messages: current,
              events: current.flatMap((entry) => toEvents(entry)),
              text: ending.data.result ?? "",
              failed: ending.data.is_error === true || ending.data.subtype !== "success",
            };
            current = [];
            const waiter = waiters.shift();
            if (waiter === undefined) turns.push(turn);
            else waiter.resolve(turn);
          }
        }
      } catch (error) {
        failure = error;
      }
      // The stream ended with no result: the process stopped, which is not an answer to any question.
      ended = true;
      for (const waiter of waiters.splice(0)) waiter.reject(stopped());
    })();

    const result = (): Promise<Turn> => {
      const ready = turns.shift();
      if (ready !== undefined) return Promise.resolve(ready);
      if (ended) return Promise.reject(stopped());
      const limit = options.timeout ?? 180_000;
      return new Promise<Turn>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`No result after ${limit / 1000} seconds.`));
        }, limit);
        waiters.push({
          resolve: (turn) => {
            clearTimeout(timer);
            resolve(turn);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        });
      });
    };

    const send = (prompt: string): void => {
      prompts.push({
        type: "user",
        message: { role: "user", content: prompt },
        parent_tool_use_id: null,
      });
    };

    return {
      query: live,
      messages,
      asked,
      errors,
      sessionId: () => messages.map(sessionIdOf).find((id) => id !== undefined),
      send,
      result,
      turn(prompt) {
        send(prompt);
        return result();
      },
      async close() {
        prompts.end();
        live.close();
        await pump;
      },
    };
  };

  return {
    program: input.program,
    model: input.model,
    folder,
    open,
    exec,
    clean,
    async repository(name, files = {}) {
      const path = await folder(name);
      await exec("git", ["init", "--quiet", "--initial-branch=main", path]);
      for (const [file, content] of Object.entries({ "README.md": `# ${name}\n`, ...files })) {
        await mkdir(dirname(join(path, file)), { recursive: true });
        await writeFile(join(path, file), content);
      }
      await exec("git", ["-C", path, "add", "--all"]);
      await exec("git", [
        "-C",
        path,
        "-c",
        "user.name=Atelier test",
        "-c",
        "user.email=test@example.com",
        "commit",
        "--quiet",
        "--message",
        "Start",
      ]);
      return path;
    },
    async tidy() {
      // Claude Code keeps each folder's sessions under a name made from the folder's path.
      const projects = join(
        process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude"),
        "projects",
      );
      const prefix = root.replaceAll(/[^A-Za-z0-9]/g, "-");
      for (const entry of await readdir(projects).catch(() => [])) {
        if (entry.startsWith(prefix))
          await rm(join(projects, entry), { recursive: true, force: true });
      }
      await rm(root, { recursive: true, force: true });
    },
    async record(name, messages) {
      if (input.recordings === undefined) return;
      await mkdir(input.recordings, { recursive: true });
      await writeRecording(join(input.recordings, `${name}.jsonl`), {
        recording: 1,
        name,
        program: input.program.version,
        sdk: SDK_VERSION,
        messages: joinPieces(messages).map((message) => clean(message)),
      });
    },
  };
}

/** Waits until `check` is true, looking every 50 milliseconds, for at most `limit` milliseconds. */
export async function until(check: () => boolean, limit = 60_000): Promise<boolean> {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return check();
}

/** The port a server is listening on. */
export function portOf(address: string | AddressInfo | null): number {
  return typeof address === "object" && address !== null ? address.port : 0;
}
