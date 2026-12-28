import type { AgentEvent } from "@atelier/protocol";

/**
 * Everything an agent might be able to do, with what each one means. The rest
 * of Atelier asks for an ability and never for the agent's name.
 *
 * Each has a probe in `@atelier/agent-testing`, which tries it on the real
 * agent. An ability that is declared and does not work is a bug.
 */
export const ABILITIES = {
  reasoningSummaries: "Gives summaries of its reasoning",
  tokenUsage: "Reports the tokens a turn used",
  interrupt: "A running turn can be stopped, and the session carries on",
  resume: "A conversation carries on in a new process",
  contextRewind: "A conversation can be taken back to an earlier point",
  fork: "A conversation can be copied and carried on separately",
  instructionFiles: "Follows the project's instruction file",
  permissionRequests: "Asks before it acts, and follows the answer and its reason",
  editablePermissionInput: "An answer to a request can change what is run",
  parallelPermissionRequests: "Several requests can wait at once",
  guard: "Every action can be checked first, even when permissions are skipped",
  planMode: "Plans without changing anything, and asks before it starts",
  questions: "Asks the person questions and reads the answers",
  subagents: "Starts helpers, reports on each, and says which one is asking",
  stopSubagent: "One helper can be stopped while the others carry on",
  sandboxCommands: "Commands can be kept out of a folder and away from a local port",
  sandboxFileTools: "Its own file tools can be kept out of the same folder",
  readOnly: "Can be started so it cannot write, run or connect",
} as const;

export type Ability = keyof typeof ABILITIES;

/** What an adapter says its agent can do. Every ability is answered. */
export type Capabilities = { readonly [ability in Ability]: boolean };

/** A point in the agent's conversation that it can be taken back to. */
export interface ContextMarker {
  /** The `marker` of the turn to go back to the end of. */
  readonly marker: string;
}

/** The answer to a permission request or a plan. */
export type Decision =
  | { readonly kind: "allow"; readonly input?: unknown }
  | { readonly kind: "deny"; readonly reason: string };

/** Something the agent is about to do. */
export interface Action {
  readonly tool: string;
  readonly input: unknown;
  /** Set when a subagent is acting. */
  readonly subagentId?: string;
}

export type Verdict = "allow" | "ask" | { readonly deny: string };

export interface StartOptions {
  /** The folder the agent works in. */
  readonly folder: string;
  /** Carry on this conversation of the agent's, when given. */
  readonly resume?: string;
  /** With `resume`: copy the conversation and carry on with the copy. */
  readonly fork?: boolean;
  /** With `resume`: carry on from this point, dropping what came after. */
  readonly from?: ContextMarker;
  /** `ask` is the default. `plan` changes nothing until a plan is approved. `skip` never asks. */
  readonly permissions?: "ask" | "plan" | "skip";
  /**
   * Called before every action, whatever `permissions` says. If it throws, the
   * action does not run.
   */
  readonly guard?: (action: Action) => Promise<Verdict>;
  /** Keep the agent out of `folder`, except the folders inside it that are named, and off local ports. */
  readonly closed?: { readonly folder: string; readonly except: readonly string[] };
  /** Start with nothing that can write, run a command or connect anywhere. */
  readonly readOnly?: boolean;
  /** Receives each of the agent's own messages as it arrives, for recording. */
  readonly trace?: (message: unknown) => void;
}

/** One conversation with an agent. */
export interface AgentSession {
  /** Sends a prompt. Events for the turn arrive through `onEvent`. */
  prompt(text: string): void;
  onEvent(listener: (event: AgentEvent) => void): void;
  /** Answers a permission request or a plan. */
  decide(requestId: string, decision: Decision): void;
  /** Answers a question, with one answer for each question asked, by its text. */
  answer(requestId: string, answers: Readonly<Record<string, string>>): void;
  /** Stops the turn that is running. */
  interrupt(): Promise<void>;
  /** Stops one subagent. */
  stopSubagent(subagentId: string): Promise<void>;
  /** Ends the agent's process. The conversation can still be resumed. */
  stop(): Promise<void>;
}

/** Which agent this is. For showing to a person, never for deciding what to do. */
export interface AgentInfo {
  /** A short name for files, such as `claude`. */
  readonly id: string;
  /** The program that was found, and its version. */
  readonly program: string;
  readonly version: string;
  /** The name of the file in a project that this agent reads instructions from. */
  readonly instructionFile: string;
}

/** The only code that knows a specific agent implements this. */
export interface AgentAdapter {
  info(): AgentInfo;
  capabilities(): Capabilities;
  /** Throws `Unsupported` when an option needs an ability the agent does not have. */
  start(options: StartOptions): Promise<AgentSession>;
}

/** Thrown when an agent is asked for something it cannot do. */
export class Unsupported extends Error {
  readonly ability: Ability;

  constructor(ability: Ability) {
    super(`This agent does not support ${ability}.`);
    this.name = "Unsupported";
    this.ability = ability;
  }
}
