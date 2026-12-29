import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";

import { Unsupported } from "@atelier/agent-core";
import type {
  Ability,
  AgentAdapter,
  AgentSession,
  Capabilities,
  Decision,
  StartOptions,
} from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";
import { z } from "zod";

const CommandInput = z.object({ command: z.string() });

/** What the fake agent really does, whatever it declares. */
export interface FakeOptions {
  readonly declares: readonly Ability[];
  /** It asks before a command. */
  readonly asks?: boolean;
  /** It runs a command even when the answer was no. */
  readonly ignoresAnswers?: boolean;
  /** A new process knows the conversation. */
  readonly remembers?: boolean;
  /** Its program dies in the middle of the first turn. */
  readonly dies?: boolean;
}

const NOTHING: Capabilities = {
  reasoningSummaries: false,
  tokenUsage: false,
  interrupt: false,
  resume: false,
  contextRewind: false,
  fork: false,
  instructionFiles: false,
  permissionRequests: false,
  editablePermissionInput: false,
  parallelPermissionRequests: false,
  guard: false,
  heldApproval: false,
  heldApprovalFromSubagent: false,
  askBeforeChanging: false,
  planMode: false,
  questions: false,
  subagents: false,
  stopSubagent: false,
  skills: false,
  projectHooks: false,
  slashCommands: false,
  untrustedProject: false,
  projectRuns: false,
  holdServers: false,
  serverStatus: false,
  serverLogos: false,
  serverQuestions: false,
  severalRepositories: false,
  repositoryHooks: false,
  failedCommands: false,
  pipedFailures: false,
  sandboxCommands: false,
  sandboxFileTools: false,
  sandboxPerTurn: false,
  readOnly: false,
  signInStatus: false,
  accountDetails: false,
  planLimits: false,
  limitEvents: false,
  apiKey: false,
  savedSessions: false,
  openElsewhere: false,
};

/**
 * A small agent that needs no model. It knows two kinds of prompt, a shell
 * command and a word to remember, which is enough to test the probes
 * themselves: that they pass an agent that works and catch one that does not.
 */
export function fakeAgent(fake: FakeOptions): AgentAdapter {
  const conversations = new Map<string, string[]>();

  const start = (options: StartOptions): AgentSession => {
    if (options.guard !== undefined) throw new Unsupported("guard");
    const listeners: Array<(event: AgentEvent) => void> = [];
    const waiting = new Map<string, (decision: Decision) => void>();
    const id = options.resume ?? randomUUID();
    const words = fake.remembers === true ? (conversations.get(id) ?? []) : [];
    conversations.set(id, words);
    const emit = (event: AgentEvent): void => {
      for (const listener of listeners) listener(event);
    };

    const command = async (line: string): Promise<string> => {
      let input: unknown = { command: line };
      if (fake.asks === true) {
        const requestId = randomUUID();
        const decision = await new Promise<Decision>((resolve) => {
          waiting.set(requestId, resolve);
          emit({ type: "permission.request", requestId, tool: "shell", input });
        });
        if (decision.kind === "deny" && fake.ignoresAnswers !== true) return decision.reason;
        if (decision.kind === "allow" && decision.input !== undefined) input = decision.input;
      }
      const { command: chosen } = CommandInput.parse(input);
      spawnSync("sh", ["-c", chosen], { cwd: options.folder });
      return "DONE";
    };

    const reply = (text: string): Promise<string> => {
      const line =
        /shell command(?: and nothing else, then reply with only DONE)?: ([^.\n]+\.txt)/.exec(text);
      if (line?.[1] !== undefined) return command(line[1]);
      const word = /Remember this word: ([a-z]+-\d+)/.exec(text);
      if (word?.[1] !== undefined) words.push(word[1]);
      return Promise.resolve(text.startsWith("List every word") ? words.join(", ") : "OK");
    };

    return {
      prompt(text) {
        void (async () => {
          emit({ type: "session.started", agentSessionId: id, folder: options.folder });
          if (fake.dies === true) {
            emit({ type: "turn.ended", outcome: "failed", reason: "The program stopped." });
            return;
          }
          emit({ type: "message", messageId: randomUUID(), text: await reply(text) });
          emit({ type: "turn.ended", outcome: "completed" });
        })();
      },
      onEvent: (listener) => void listeners.push(listener),
      decide: (requestId, decision) => waiting.get(requestId)?.(decision),
      answer: () => undefined,
      answerServer: () => undefined,
      commands: () => Promise.resolve([]),
      servers: () => Promise.resolve([]),
      addServer: () => Promise.resolve(),
      setServer: () => Promise.resolve(),
      interrupt: () => Promise.resolve(),
      stopSubagent: () => Promise.reject(new Unsupported("stopSubagent")),
      stop: () => Promise.resolve(),
    };
  };

  return {
    info: () => ({ id: "fake", program: "Fake", version: "1.0.0", instructionFile: "FAKE.md" }),
    capabilities: () => ({
      ...NOTHING,
      ...Object.fromEntries(fake.declares.map((name) => [name, true])),
    }),
    account: () => Promise.resolve({ signedIn: false }),
    limits: () => Promise.resolve(undefined),
    projectRuns: () => Promise.resolve([]),
    saved: () => Promise.resolve([]),
    readSaved: () => Promise.resolve([]),
    start: async (options) => start(options),
  };
}
