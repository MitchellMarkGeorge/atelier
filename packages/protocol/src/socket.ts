import { z } from "zod";

import { SubagentProgress, ToolOutput } from "./agent-event.ts";
import { ErrorInfo } from "./error.ts";
import { EventRecord } from "./event.ts";
import { EventId, SessionId, TurnId } from "./id.ts";
import { SeenLimit } from "./loopback.ts";
import { Session } from "./session.ts";

/**
 * The messages on a socket between a client and a runner. Each is the body of
 * an `Envelope` with the same `type`. The client speaks first, with `hello`,
 * and nothing else is answered until the runner has said `welcome`.
 */

/** The last event a client holds. */
const Held = z.object({
  seq: z.number().int().positive(),
  /** Its id, so a runner whose data was put back from a backup can tell that it is another history. */
  id: EventId,
});

/** What a client sends. */
export const CLIENT_MESSAGES = {
  /** The oldest and the newest version of the protocol it speaks. */
  hello: z.object({
    oldest: z.number().int().positive(),
    newest: z.number().int().positive(),
  }),
  /** Sends what came after `after`, or everything, then whatever happens next. */
  "session.follow": z.object({ sessionId: SessionId, after: Held.optional() }),
  "session.leave": z.object({ sessionId: SessionId }),
  /** Someone opened a step, so its output is wanted while it runs. */
  "step.open": z.object({ sessionId: SessionId, toolCallId: z.string().min(1) }),
  "step.close": z.object({ sessionId: SessionId, toolCallId: z.string().min(1) }),
} as const;

/** What a runner sends. */
export const RUNNER_MESSAGES = {
  /** The version both will use. */
  welcome: z.object({ version: z.number().int().positive() }),
  /** Saved events of one session, in order and with none left out. */
  "session.events": z.object({ sessionId: SessionId, events: z.array(EventRecord).min(1) }),
  /** The client now holds everything up to `lastSeq`. What follows is new. */
  "session.current": z.object({
    sessionId: SessionId,
    lastSeq: z.number().int().nonnegative(),
  }),
  /** What the client holds is not this runner's history. Drop it: everything is sent again. */
  "session.reset": z.object({ sessionId: SessionId }),
  /** A session was made, or its row in a list changed. Sent for every session, followed or not. */
  "session.changed": z.object({ session: Session }),
  /** An agent spoke of the person's plan. This is every limit it has spoken of since the runner started. */
  "agent.limits": z.object({ agent: z.string().min(1), limits: z.array(SeenLimit) }),
  /** Something worth showing now and not worth keeping. It may be missed, and is never sent again. */
  "session.live": z.object({
    sessionId: SessionId,
    turnId: TurnId,
    event: z.discriminatedUnion("type", [ToolOutput, SubagentProgress]),
  }),
  /** `replyTo` is the id of the message that could not be done. */
  error: z.object({ replyTo: z.string().optional(), error: ErrorInfo }),
} as const;

export type ClientMessageType = keyof typeof CLIENT_MESSAGES;
export type RunnerMessageType = keyof typeof RUNNER_MESSAGES;
export type ClientMessage = {
  [Type in ClientMessageType]: {
    readonly type: Type;
    readonly body: z.infer<(typeof CLIENT_MESSAGES)[Type]>;
  };
}[ClientMessageType];
export type RunnerMessage = {
  [Type in RunnerMessageType]: {
    readonly type: Type;
    readonly body: z.infer<(typeof RUNNER_MESSAGES)[Type]>;
  };
}[RunnerMessageType];

/** Picks the newest version both ends speak, or nothing when there is none. */
export function agreeVersion(
  theirs: { readonly oldest: number; readonly newest: number },
  ours: { readonly oldest: number; readonly newest: number },
): number | undefined {
  const version = Math.min(theirs.newest, ours.newest);
  return version >= Math.max(theirs.oldest, ours.oldest) ? version : undefined;
}

function isClientType(type: string): type is ClientMessageType {
  return Object.hasOwn(CLIENT_MESSAGES, type);
}

function isRunnerType(type: string): type is RunnerMessageType {
  return Object.hasOwn(RUNNER_MESSAGES, type);
}

/** These two are for a message whose body was just checked. */
function isClientMessage(message: { type: string; body: unknown }): message is ClientMessage {
  return isClientType(message.type);
}

function isRunnerMessage(message: { type: string; body: unknown }): message is RunnerMessage {
  return isRunnerType(message.type);
}

/** Checks a message from a client. Gives nothing for a type this build does not know. Throws on a bad body. */
export function readClientMessage(message: {
  readonly type: string;
  readonly body?: unknown;
}): ClientMessage | undefined {
  const { type } = message;
  if (!isClientType(type)) return undefined;
  const read = { type, body: CLIENT_MESSAGES[type].parse(message.body) };
  return isClientMessage(read) ? read : undefined;
}

/** Checks a message from a runner, in the same way. */
export function readRunnerMessage(message: {
  readonly type: string;
  readonly body?: unknown;
}): RunnerMessage | undefined {
  const { type } = message;
  if (!isRunnerType(type)) return undefined;
  const read = { type, body: RUNNER_MESSAGES[type].parse(message.body) };
  return isRunnerMessage(read) ? read : undefined;
}
