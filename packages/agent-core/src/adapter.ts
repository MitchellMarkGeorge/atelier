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
  heldApproval: "An approval can wait with nothing running, and be answered after a restart",
  heldApprovalFromSubagent: "The same, when a helper is the one asking",
  askBeforeChanging: "Asks before its file tools change a named file or folder, always",
  planMode: "Plans without changing anything, and asks before it starts",
  questions: "Asks the person questions and reads the answers",
  subagents: "Starts helpers, reports on each, and says which one is asking",
  stopSubagent: "One helper can be stopped while the others carry on",
  skills: "Uses the project's skills",
  projectHooks: "Runs the project's own hooks before a command",
  slashCommands: "Lists the project's commands, and runs one sent as a prompt",
  untrustedProject:
    "Runs nothing a project brings until it is trusted, and follows its instructions",
  projectRuns: "Lists what a project would run, before it starts",
  holdServers: "A project's MCP servers can be held, and started once allowed",
  serverStatus: "Says which MCP servers work or failed, and can turn one off",
  serverLogos: "Passes on the logos an MCP server declares",
  serverQuestions: "Passes on an MCP server's question, and the answer to it",
  severalRepositories: "Works in several repositories, with each one's instructions and skills",
  repositoryHooks: "Loads the hooks and MCP servers of each of several repositories",
  failedCommands: "Says when a command failed",
  pipedFailures: "Says when a command failed whose output went through a pipe",
  sandboxCommands: "Commands can be kept out of a folder and away from a local port",
  sandboxFileTools: "Its own file tools can be kept out of the same folder",
  sandboxPerTurn: "The sandbox can be on for one turn and off for the next",
  readOnly: "Can be started so it cannot write, run or connect",
  signInStatus: "Says whether someone is signed in, and how",
  accountDetails: "Names the person who is signed in, and their plan",
  planLimits: "Says how much of a plan is used, without starting a turn",
  limitEvents: "Says during a turn how close a limit is",
  apiKey: "An API key can pay in place of the sign-in, and is shown as paying",
  savedSessions: "Its own saved conversations can be listed and read",
  openElsewhere: "Says when a saved conversation is open in another program",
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

/**
 * What a check says about an action. `later` ends the turn with the action
 * saved. The next time the conversation is resumed, the check is asked again.
 */
export type Verdict = "allow" | "ask" | "later" | { readonly deny: string };

/** An MCP server: a program on this computer, or an address. */
export type McpServer =
  | {
      readonly command: string;
      readonly args?: readonly string[];
      readonly env?: Readonly<Record<string, string>>;
    }
  | { readonly url: string };

export interface ServerStatus {
  readonly name: string;
  readonly state: "connected" | "starting" | "failed" | "needs-sign-in" | "off";
  readonly error?: string;
  readonly tools: readonly string[];
  /** Addresses of the server's own logos. Untrusted. */
  readonly logos: readonly string[];
}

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
  /**
   * Files and folders the agent's file tools may not change without asking,
   * whatever `permissions` and `guard` say. A refusal by `guard` still holds.
   * Reading them does not ask. Commands are kept out with `closed`.
   */
  readonly askBefore?: readonly string[];
  /** Keep the agent out of `folder`, except the folders inside it that are named, and off local ports. */
  readonly closed?: { readonly folder: string; readonly except: readonly string[] };
  /**
   * Whether the person trusts this project. Without it nothing the project
   * brings is run: no hooks, no servers, no other settings, and no skills or
   * commands, because those can carry hooks. Its instructions are followed.
   */
  readonly trustProject?: boolean;
  /** Repositories inside `folder`, each with its own instructions, skills, hooks and servers. */
  readonly repositories?: readonly string[];
  /** MCP servers the app hands over, by name. */
  readonly servers?: Readonly<Record<string, McpServer>>;
  /** Servers the project lists that must not be started. */
  readonly holdServers?: readonly string[];
  /** Start with nothing that can write, run a command or connect anywhere. */
  readonly readOnly?: boolean;
  /** Pay with this key in place of the sign-in. */
  readonly apiKey?: string;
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
  /** Answers an MCP server's question. `undefined` declines it. */
  answerServer(requestId: string, answer: Readonly<Record<string, string>> | undefined): void;
  /** The commands a prompt can start with, without the slash. */
  commands(): Promise<readonly string[]>;
  servers(): Promise<readonly ServerStatus[]>;
  /** Starts a server in the running session. */
  addServer(name: string, server: McpServer): Promise<void>;
  /** Turns a server on or off for this session. */
  setServer(name: string, on: boolean): Promise<void>;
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

/** Something a project brings that takes effect once it is trusted. For a person to read. */
export interface ProjectRun {
  /** `setting` is anything else the project sets for the agent. It can run a program too. */
  readonly kind: "server" | "hook" | "setting";
  readonly name: string;
  /** The command, address or value, exactly as the project has it. */
  readonly runs: string;
  /** The file it is in, from the project's folder. */
  readonly file: string;
}

/**
 * What a person's trust is given to, as text to keep and compare. When it is
 * not the same any more, the project has changed and the person is asked
 * again. It covers what is run and not the content of the programs named.
 */
export function trustKey(runs: readonly ProjectRun[]): string {
  return JSON.stringify(
    runs
      .map(({ kind, name, runs: what, file }) => JSON.stringify([kind, file, name, what]))
      .toSorted(),
  );
}

/** Who the agent works for. Anything an agent does not say is left out. */
export interface Account {
  /** Whether a sign-in or a key is set up. It does not say that it works. */
  readonly signedIn: boolean;
  /** The agent's own word for how, such as a token or a key. */
  readonly method?: string;
  /** What pays for a turn. */
  readonly payer?: "sign-in" | "key";
  readonly email?: string;
  readonly organization?: string;
  readonly plan?: string;
}

/** One limit of a plan. */
export interface Limit {
  /** Which limit this is, in the agent's own words. */
  readonly window: string;
  /** How much is used, from 0 to 1. */
  readonly used: number;
  /** When it starts again, as an ISO date. */
  readonly resetsAt?: string;
}

/** A conversation the agent keeps on this computer, whoever started it. */
export interface SavedSession {
  readonly id: string;
  readonly folder?: string;
  /** Its name, or the start of its first prompt. */
  readonly title?: string;
  /** Milliseconds since 1970. */
  readonly changedAt: number;
  /** A running program has it open. Carrying it on now would mix two conversations. */
  readonly open: boolean;
}

export type SavedEntry =
  | { readonly kind: "prompt"; readonly text: string }
  | { readonly kind: "event"; readonly event: AgentEvent };

/** The only code that knows a specific agent implements this. */
export interface AgentAdapter {
  info(): AgentInfo;
  capabilities(): Capabilities;
  /** What a project would run if it were trusted. Runs nothing itself. */
  projectRuns(folder: string): Promise<readonly ProjectRun[]>;
  /** Who would be working if a session started now, with this key when given. */
  account(options?: { readonly apiKey?: string }): Promise<Account>;
  /** The limits of the plan. `undefined` when this sign-in has none to report. */
  limits(): Promise<readonly Limit[] | undefined>;
  /** The conversations saved for a folder, or all of them. */
  saved(folder?: string): Promise<readonly SavedSession[]>;
  readSaved(session: Pick<SavedSession, "id" | "folder">): Promise<readonly SavedEntry[]>;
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
