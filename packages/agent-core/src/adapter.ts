import type { AgentEvent } from "@atelier/protocol";

/**
 * What an agent can do. The rest of Atelier asks for an ability and never for
 * the agent's name. An ability that is declared and does not work is a bug.
 */
export interface Capabilities {
  /** The agent can give summaries of its reasoning. */
  readonly reasoningSummaries: boolean;
  /** The conversation can be taken back to an earlier message. */
  readonly contextRewind: boolean;
  /** A conversation can be copied and carried on separately. */
  readonly fork: boolean;
  /** The agent can plan without changing anything, and ask before it starts. */
  readonly planMode: boolean;
  /** The agent can start helpers of its own, and reports on them. */
  readonly subagents: boolean;
  /** The agent reports the tokens it used. */
  readonly tokenUsage: boolean;
  /** An answer to a permission request can change the tool's input. */
  readonly editablePermissionInput: boolean;
}

/** A point in the agent's conversation that it can be taken back to. */
export interface ContextMarker {
  /** The agent's own id for the message at that point. */
  readonly messageId: string;
}

/** The answer to a permission request. */
export type Decision =
  | { readonly kind: "allow"; readonly input?: unknown }
  | { readonly kind: "deny"; readonly reason: string };

export interface StartOptions {
  /** The folder the agent works in. */
  readonly folder: string;
  /** Carry on this conversation of the agent's, when given. */
  readonly resume?: string;
  /** With `resume`: copy the conversation and carry on with the copy. */
  readonly fork?: boolean;
  /** With `resume`: carry on from this point, dropping what came after. */
  readonly from?: ContextMarker;
}

/** One conversation with an agent. */
export interface AgentSession {
  /** Sends a prompt. Events for the turn arrive through `onEvent`. */
  prompt(text: string): void;
  onEvent(listener: (event: AgentEvent) => void): void;
  /** Answers a permission request. */
  decide(requestId: string, decision: Decision): void;
  /** Stops the turn that is running. */
  interrupt(): Promise<void>;
  /** Ends the agent's process. The conversation can still be resumed. */
  stop(): Promise<void>;
}

/** The only code that knows a specific agent implements this. */
export interface AgentAdapter {
  capabilities(): Capabilities;
  start(options: StartOptions): Promise<AgentSession>;
}

/** Thrown when an agent is asked for something it did not declare. */
export class Unsupported extends Error {
  readonly ability: keyof Capabilities;

  constructor(ability: keyof Capabilities) {
    super(`This agent does not support ${ability}.`);
    this.name = "Unsupported";
    this.ability = ability;
  }
}
