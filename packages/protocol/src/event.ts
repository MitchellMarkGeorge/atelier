import { z } from "zod";

import {
  ActionHeld,
  Message,
  PermissionRequest,
  PlanProposed,
  QuestionAsked,
  Reasoning,
  ServerAsked,
  SessionStarted,
  SubagentEnded,
  SubagentStarted,
  ToolCall,
  ToolResult,
  TurnEnded,
  Usage,
} from "./agent-event.ts";
import { ErrorInfo } from "./error.ts";
import { CheckpointId, EventId, PersonId, PromptId, RollbackId, SessionId, TurnId } from "./id.ts";

/**
 * A session is a list of events that is only ever added to. Everything a
 * screen shows about a session can be worked out from it.
 *
 * Each event is a plain header and a body. In a shared session the body will
 * be locked before it leaves the computer and the header will not, so nothing
 * private belongs in a header: no names, titles, folders or text.
 *
 * Everyone in a shared session gets every event. What is only the owner's
 * business is in no body either: folders, plan limits, costs and accounts.
 *
 * Saved events are never rewritten. A new version of Atelier may add a type,
 * or an optional field to a body, and must keep reading everything older.
 * `history.test.ts` holds it to that.
 */

/** Who did it. An agent's turn says whose prompt it is answering. */
export const Author = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("person"), id: PersonId }),
  /** `agent` is the agent's short name, such as `claude`. */
  z.object({ kind: z.literal("agent"), agent: z.string().min(1) }),
  /** Atelier itself, such as when it carries on after a crash. */
  z.object({ kind: z.literal("atelier") }),
]);

const HEADER = {
  id: EventId,
  sessionId: SessionId,
  /** Its place in the session: 1, 2, 3, with none left out. */
  seq: z.number().int().positive(),
  /** Milliseconds since 1970, on the computer that made it. Order comes from `seq`, not from this. */
  time: z.number().int().nonnegative(),
  author: Author,
  /** The turn it is part of. Left out for what happens between turns. */
  turnId: TurnId.optional(),
  sizes: z.object({
    /** Bytes of the body as JSON in UTF-8, before it is locked. */
    body: z.number().int().nonnegative(),
  }),
};

/** What a store or a relay needs to know about an event. It never opens the body. */
export const EventHeader = z.object({ ...HEADER, type: z.string().min(1) });

/** An event whose type and body have not been looked at. What is kept and passed on. */
export const EventRecord = EventHeader.extend({ body: z.unknown() });

/**
 * How much the agent may do before it asks, as the person chose it. A risky
 * action asks in every one of them.
 *
 * - `ask`: before each edit and each command.
 * - `edits`: edits are allowed, commands ask.
 * - `commands`: edits and commands are allowed.
 * - `plan`: it reads and proposes, and changes nothing until the plan is approved.
 */
export const PermissionMode = z.enum(["ask", "edits", "commands", "plan"]);

/** `ready`, `merged` and `archived` are where a session ends up. Only `archived` stops it taking prompts. */
export const SessionState = z.enum(["active", "ready", "merged", "archived"]);

const requestId = z.string().min(1);

/** The body of each type of event. */
export const EVENT_BODIES = {
  // The session itself.
  "session.created": z.object({
    title: z.string(),
    agent: z.string().min(1),
    permissions: PermissionMode,
  }),
  "session.renamed": z.object({ title: z.string() }),
  /** How much the agent may do before it asks. It counts from the agent's next action. */
  "session.permissions-changed": z.object({ permissions: PermissionMode }),
  "session.state-changed": z.object({ state: SessionState }),

  // Prompts. One waits in the queue from `prompt.queued` until `turn.started` names it.
  "prompt.queued": z.object({ promptId: PromptId, text: z.string() }),
  "prompt.changed": z.object({ promptId: PromptId, text: z.string() }),
  "prompt.removed": z.object({ promptId: PromptId }),

  // A turn: the agent's work on one prompt.
  "turn.started": z.object({ promptId: PromptId }),
  /** Someone pressed Stop. `turn.ended` follows once the agent has stopped. */
  "turn.stop-requested": z.object({}),
  /** The turn was cut off and is being carried on. */
  "turn.resumed": z.object({
    reason: z.enum(["crash", "restart", "answered", "asked"]),
    /** How many times it has crashed so far. */
    crashes: z.number().int().nonnegative(),
  }),
  /** The turn was cut off and waits for a person, who can carry it on or stop it. */
  "turn.paused": z.object({
    /** It crashed too often, or the agent could not be started. */
    reason: z.enum(["crashes", "agent-failed"]),
    crashes: z.number().int().nonnegative(),
  }),
  "turn.ended": TurnEnded.omit({ type: true, died: true }).extend({
    /** It stopped at a limit of the owner's plan. Which one, and when it resets, stays on their computer. */
    limited: z.boolean().optional(),
  }),

  // What the agent did. These are the agent's own events as `agent-event.ts` has them.
  /** The agent's id for the conversation and its folder are not here: they stay on the computer. */
  "agent.started": SessionStarted.pick({ model: true, programVersion: true }),
  message: Message.omit({ type: true }),
  reasoning: Reasoning.omit({ type: true }),
  "tool.call": ToolCall.omit({ type: true }),
  "tool.result": ToolResult.omit({ type: true }).extend({
    /** Characters taken out of the middle of a long output. */
    omitted: z.number().int().positive().optional(),
  }),
  "action.held": ActionHeld.omit({ type: true }),
  "subagent.started": SubagentStarted.omit({ type: true }),
  "subagent.ended": SubagentEnded.omit({ type: true }),
  /** Tokens only. What they cost is between the owner and whoever they pay. */
  usage: Usage.omit({ type: true, costUsd: true }),

  // What the agent asks a person, and the answer. `requestId` joins the two.
  "permission.request": PermissionRequest.omit({ type: true }),
  "permission.answered": z.object({
    requestId,
    answer: z.enum(["allow", "deny"]),
    /** Why not. The agent is told. */
    reason: z.string().optional(),
    /** What was allowed in place of what was asked for. */
    input: z.unknown().optional(),
  }),
  "plan.proposed": PlanProposed.omit({ type: true }),
  "plan.answered": z.object({
    requestId,
    answer: z.enum(["approve", "deny"]),
    reason: z.string().optional(),
  }),
  "question.asked": QuestionAsked.omit({ type: true }),
  /** One answer for each question, by the question's text. */
  "question.answered": z.object({ requestId, answers: z.record(z.string(), z.string()) }),
  "server.asked": ServerAsked.omit({ type: true }),
  /** Without `answers`, the person declined. */
  "server.answered": z.object({
    requestId,
    answers: z.record(z.string(), z.string()).optional(),
  }),
  /** It is not being asked any more, and nobody answered. */
  "request.closed": z.object({
    requestId,
    reason: z.enum(["turn-ended", "agent-stopped"]),
  }),

  /**
   * Something failed that is not the agent's own doing. What follows says whether work goes on.
   * It has the code and its plain meaning. What a program said as it failed can name folders and
   * accounts, so that is the session's `problem`, which stays on the computer.
   */
  error: z.object({ error: ErrorInfo }),

  // Nothing writes these yet: see PLANNED.
  "file.changed": z.object({
    toolCallId: z.string().min(1).optional(),
    files: z
      .array(
        z.object({
          /** Which repository, when the session has several. */
          repository: z.string().optional(),
          /** From the top of the repository, or of the session's folder. */
          path: z.string().min(1),
          change: z.enum(["added", "changed", "removed", "renamed"]),
          /** The old path of a renamed file. */
          from: z.string().optional(),
          added: z.number().int().nonnegative().optional(),
          removed: z.number().int().nonnegative().optional(),
        }),
      )
      .min(1),
  }),
  "checkpoint.saved": z.object({
    checkpointId: CheckpointId,
    /** What a person calls it: checkpoint 4. */
    number: z.number().int().positive(),
    /** Set when a person saved it and gave it a name. */
    name: z.string().optional(),
  }),
  "rollback.proposed": z.object({
    rollbackId: RollbackId,
    checkpointId: CheckpointId,
    /** Only the conversation goes back. */
    chatOnly: z.boolean(),
  }),
  "rollback.applied": z.object({
    rollbackId: RollbackId,
    checkpointId: CheckpointId,
    chatOnly: z.boolean(),
    /** Saved just before, so the rollback can be undone. */
    undoCheckpointId: CheckpointId.optional(),
    /** Files left alone because a person changed them since. */
    kept: z.array(z.string()).optional(),
  }),
  "summary.written": z.object({
    intent: z.string(),
    decisions: z.array(z.string()),
    changes: z.array(z.string()),
    tested: z.array(z.string()),
  }),
  "pull-request.added": z.object({
    repository: z.string().min(1),
    number: z.number().int().positive(),
    url: z.string().min(1),
    title: z.string(),
    branch: z.string().min(1),
    into: z.string().min(1),
  }),
  "pull-request.changed": z.object({
    repository: z.string().min(1),
    number: z.number().int().positive(),
    state: z.enum(["draft", "open", "merged", "closed"]),
  }),
} as const;

export type EventType = keyof typeof EVENT_BODIES;
export type EventBody<Type extends EventType> = z.infer<(typeof EVENT_BODIES)[Type]>;

/**
 * Types that no code writes yet. They are here so screens can be drawn, and
 * can still change. A type leaves this list in the change that first writes
 * it, and from then on it is held to what was saved.
 */
export const PLANNED: readonly EventType[] = [
  "file.changed",
  "checkpoint.saved",
  "rollback.proposed",
  "rollback.applied",
  "summary.written",
  "pull-request.added",
  "pull-request.changed",
];

export type Author = z.infer<typeof Author>;
export type EventHeader = z.infer<typeof EventHeader>;
export type EventRecord = z.infer<typeof EventRecord>;
export type PermissionMode = z.infer<typeof PermissionMode>;
export type SessionState = z.infer<typeof SessionState>;

/** An event whose body has been checked. Look at `type` to know what the body is. */
export type SessionEvent = {
  [Type in EventType]: Omit<EventHeader, "type"> & {
    readonly type: Type;
    readonly body: EventBody<Type>;
  };
}[EventType];

export function isEventType(type: string): type is EventType {
  return Object.hasOwn(EVENT_BODIES, type);
}

export const EVENT_TYPES: readonly EventType[] = Object.keys(EVENT_BODIES).filter(isEventType);

/** True when `event` is of a known type. Whoever calls this has checked the body already. */
function isKnown(event: EventRecord): event is SessionEvent {
  return isEventType(event.type);
}

/** Calls an event by its type. Only for a body that was just made or just checked. */
export function asEvent(event: EventRecord): SessionEvent {
  if (!isKnown(event)) throw new Error(`There is no event of type ${event.type}.`);
  return event;
}

/**
 * Checks an event's body. Gives nothing for a type this build does not know,
 * which a newer build wrote: leave it out and carry on. Throws when the type
 * is known and the body is not what it should be.
 */
export function readEvent(record: EventRecord): SessionEvent | undefined {
  if (!isEventType(record.type)) return undefined;
  return asEvent({ ...record, body: EVENT_BODIES[record.type].parse(record.body) });
}

/** What goes in `sizes.body`. Counted by hand, so it needs nothing from Node or from a browser. */
export function bodySize(body: unknown): number {
  let size = 0;
  for (const character of JSON.stringify(body)) {
    const code = character.codePointAt(0) ?? 0;
    size += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x1_0000 ? 3 : 4;
  }
  return size;
}
