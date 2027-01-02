import { PermissionMode, PromptId, SessionId, SessionState, TurnId } from "@atelier/protocol";
import type { EventRecord, PersonId, QueuedPrompt, RequestId } from "@atelier/protocol";
import { z } from "zod";

/**
 * What the runner needs from a database, in its own words. It knows nothing
 * of tables or files, and the program that starts the runner hands it one.
 * Every store passes the tests in `@atelier/store-testing`.
 */

/** Something the agent waits for a person to answer. */
export const OpenAsk = z.object({
  /** The type of the event that asked. */
  type: z.enum(["permission.request", "plan.proposed", "question.asked", "server.asked"]),
  /** The agent's own id for it. */
  requestId: z.string().min(1),
  /** What was asked, as text that is the same when it is asked again. */
  about: z.string(),
  /** A helper asks. It may work on after the turn ends, and its question with it. */
  fromHelper: z.boolean(),
});

/** What a person answered. Each kind goes to the agent in its own way. */
export const PersonAnswer = z.discriminatedUnion("kind", [
  /** To a permission request or a plan. `input` is what to do in place of what was asked for. */
  z.object({ kind: z.literal("allow"), input: z.unknown().optional() }),
  z.object({ kind: z.literal("deny"), reason: z.string() }),
  /** To a question, or to an MCP server. Without `answers`, the person declined. */
  z.object({
    kind: z.literal("answers"),
    answers: z.record(z.string(), z.string()).optional(),
  }),
]);

const GivenAnswer = z.object({
  about: z.string(),
  answer: PersonAnswer,
});

/**
 * The turn a session is on. It says what has to be running, so it is also the
 * work to pick up after a crash: a saved turn with no agent behind it is one
 * that was cut off.
 */
export const Turn = z.object({
  id: TurnId,
  promptId: PromptId,
  /** Kept here because the prompt leaves the queue when its turn starts. */
  text: z.string(),
  /** `stopping`: someone pressed Stop. `paused`: it waits for a person to carry it on. */
  phase: z.enum(["running", "stopping", "paused"]),
  /** How many times the agent or the runner died in it. */
  crashes: z.number().int().nonnegative(),
  /** The agent has reported something since the turn began, so it has the prompt. */
  reached: z.boolean(),
  /** Answers the agent died before it got. It gets them if it asks exactly the same again. */
  given: z.array(GivenAnswer),
  /** The runner stopped on purpose, so what comes next is not a crash. */
  atRest: z.boolean().optional(),
});

/** A session as it is saved: what a list shows, and what stays on the computer. */
export const SavedSession = z.object({
  id: SessionId,
  title: z.string(),
  state: SessionState,
  agent: z.string().min(1),
  folder: z.string().min(1),
  permissions: PermissionMode,
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  /** The `seq` of its newest event. */
  lastSeq: z.number().int().nonnegative(),
  /** The agent's own id for its conversation, to carry it on in a new process. */
  agentSessionId: z.string().min(1).optional(),
  turn: Turn.optional(),
  /** What a program said as it failed. Not in an event, because it may name folders and accounts. */
  problem: z.string().optional(),
  asks: z.array(OpenAsk),
  /** The prompts in the queue wait for a person, because the last turn failed or the session was put away. */
  queueHeld: z.boolean().optional(),
});

export type PersonAnswer = z.infer<typeof PersonAnswer>;
export type OpenAsk = z.infer<typeof OpenAsk>;
export type Turn = z.infer<typeof Turn>;
export type SavedSession = z.infer<typeof SavedSession>;

/** What a request did, kept so that a repeat of it gets the same reply and does nothing. */
export interface Receipt {
  readonly requestId: RequestId;
  /** Made from everything in the request. The same id with another fingerprint is a mistake. */
  readonly fingerprint: string;
  /** Plain JSON. */
  readonly reply: unknown;
  readonly time: number;
}

/** One change to one session. All of it is saved, or none of it. */
export interface Change {
  /** The session as it is after the change. */
  readonly session: SavedSession;
  /** The `lastSeq` the change was worked out from, and 0 for a new session. */
  readonly after: number;
  /** Numbered from `after` + 1. */
  readonly events: readonly EventRecord[];
  /** Prompts that join the end of the queue. */
  readonly queued?: readonly QueuedPrompt[];
  /** Prompts in the queue whose text changes. */
  readonly changed?: readonly Pick<QueuedPrompt, "id" | "text">[];
  /** Prompts that leave the queue, because a turn took them or a person removed them. */
  readonly unqueued?: readonly PromptId[];
  readonly receipt?: Receipt;
}

/**
 * Thrown by `commit` when the session is no longer where the change was worked
 * out from, or the request was already done. Nothing was saved.
 */
export class StoreConflict extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoreConflict";
  }
}

export interface Store {
  /** Saves a change. Once it returns, the change survives a crash. */
  commit(change: Change): Promise<void>;
  session(id: SessionId): Promise<SavedSession | undefined>;
  /** Every session, newest first. */
  sessions(): Promise<readonly SavedSession[]>;
  /** Events with a `seq` above `after`, in order, at most `limit` of them. */
  events(id: SessionId, after: number, limit: number): Promise<readonly EventRecord[]>;
  /** The prompts that wait, in the order they will be taken. */
  queue(id: SessionId): Promise<readonly QueuedPrompt[]>;
  receipt(id: RequestId): Promise<Receipt | undefined>;
  /** The person this computer belongs to. `first` becomes that person when there is none yet. */
  person(first: PersonId): Promise<PersonId>;
  close(): Promise<void>;
}
