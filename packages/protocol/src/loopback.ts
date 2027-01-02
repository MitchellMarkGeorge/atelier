import { z } from "zod";

import { RateLimit } from "./agent-event.ts";
import { ErrorInfo } from "./error.ts";
import type { ErrorCode } from "./error.ts";
import { EventRecord, PermissionMode } from "./event.ts";
import { PersonId, PromptId, RequestId, SessionId } from "./id.ts";
import { QueuedPrompt, Session } from "./session.ts";

/**
 * What the app can ask the runner on the same computer, over the loopback
 * server. The hosted service will have a contract of its own.
 *
 * Every request can also fail with `bad-request`, `not-allowed`,
 * `storage-failed` or `internal`, so those are not repeated below.
 */
interface Operation {
  /** `change` takes a `requestId`, and a repeat of it is not done twice. */
  readonly kind: "read" | "change";
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  readonly errors: readonly ErrorCode[];
}

/** Agents take long prompts, but one larger than this is a mistake. */
export const MAX_PROMPT_LENGTH = 1_000_000;
/** The most events one `session.events` gives. */
export const MAX_EVENTS = 1_000;

/** A limit of the person's plan, and when the agent last spoke of it. Old once `resetsAt` has passed. */
export const SeenLimit = RateLimit.omit({ type: true }).extend({
  seenAt: z.number().int().nonnegative(),
});

const Nothing = z.object({});
const Text = z
  .string()
  .max(MAX_PROMPT_LENGTH)
  .refine((text) => text.trim() !== "", "There is nothing in it.");
const Title = z.string().trim().min(1).max(200);

/** What every change to a session starts with. */
const Change = z.object({ requestId: RequestId, sessionId: SessionId });
/** `answering` is the `requestId` in the event that asked. */
const Answer = Change.extend({ answering: z.string().min(1) });

const ANSWER_ERRORS = ["not-found", "already-answered"] as const;
const PROMPT_ERRORS = ["not-found", "prompt-started"] as const;

export const LOOPBACK = {
  /** Who and what this runner is. */
  "runner.info": {
    kind: "read",
    input: Nothing,
    output: z.object({
      protocol: z.number().int().positive(),
      /** This computer's own person, shown as You. */
      personId: PersonId,
      agents: z.array(
        z.object({
          id: z.string().min(1),
          program: z.string(),
          version: z.string(),
          /** The names of what it can do, from the list in agent-core. */
          abilities: z.array(z.string()),
          /** What the agent last said of each limit of the person's plan. Empty until a turn says so. */
          limits: z.array(SeenLimit),
        }),
      ),
    }),
    errors: [],
  },
  /** A ticket that opens one socket, once, in the next few seconds. */
  "socket.ticket": {
    kind: "read",
    input: Nothing,
    output: z.object({ ticket: z.string().min(1), expiresAt: z.number().int() }),
    errors: [],
  },

  "session.create": {
    kind: "change",
    input: z.object({
      requestId: RequestId,
      /** A folder on this computer, from the root. */
      folder: z.string().min(1),
      agent: z.string().min(1),
      permissions: PermissionMode.default("ask"),
      /** Left out, it is the start of the prompt. */
      title: Title.optional(),
      prompt: Text.optional(),
    }),
    output: z.object({ session: Session, promptId: PromptId.optional() }),
    errors: ["request-id-reused", "folder-missing", "agent-missing"],
  },
  "session.list": {
    kind: "read",
    input: Nothing,
    output: z.object({ sessions: z.array(Session) }),
    errors: [],
  },
  "session.get": {
    kind: "read",
    input: z.object({ sessionId: SessionId }),
    output: z.object({
      session: Session,
      /** In the order the agent will get them. */
      queue: z.array(QueuedPrompt),
    }),
    errors: ["not-found"],
  },
  /** Saved events, oldest first. To follow a session as it happens, use the socket. */
  "session.events": {
    kind: "read",
    input: z.object({
      sessionId: SessionId,
      /** Only events after this `seq`. */
      after: z.number().int().nonnegative().default(0),
      limit: z.number().int().positive().max(MAX_EVENTS).default(MAX_EVENTS),
    }),
    output: z.object({ events: z.array(EventRecord), more: z.boolean() }),
    errors: ["not-found"],
  },
  "session.rename": {
    kind: "change",
    input: Change.extend({ title: Title }),
    output: z.object({ session: Session }),
    errors: ["request-id-reused", "not-found"],
  },
  /**
   * Changes how much the agent may do before it asks. It counts from the agent's next action, also
   * in a turn that is running. What it is asking already still waits for an answer.
   */
  "session.set-permissions": {
    kind: "change",
    input: Change.extend({ permissions: PermissionMode }),
    output: z.object({ session: Session }),
    errors: ["request-id-reused", "not-found"],
  },
  /** Puts the session away. A turn that is running is stopped, and prompts in the queue are kept. */
  "session.archive": {
    kind: "change",
    input: Change,
    output: z.object({ session: Session }),
    errors: ["request-id-reused", "not-found"],
  },
  "session.restore": {
    kind: "change",
    input: Change,
    output: z.object({ session: Session }),
    errors: ["request-id-reused", "not-found"],
  },

  /** Adds a prompt to the queue, and lets a queue that was waiting go on. */
  "prompt.send": {
    kind: "change",
    input: Change.extend({ text: Text }),
    output: z.object({ promptId: PromptId }),
    errors: ["request-id-reused", "not-found", "session-archived"],
  },
  "prompt.change": {
    kind: "change",
    input: Change.extend({ promptId: PromptId, text: Text }),
    output: Nothing,
    errors: ["request-id-reused", ...PROMPT_ERRORS],
  },
  "prompt.remove": {
    kind: "change",
    input: Change.extend({ promptId: PromptId }),
    output: Nothing,
    errors: ["request-id-reused", ...PROMPT_ERRORS],
  },

  /** Stops the turn that is running, or gives up one that is paused. The next prompt then starts. */
  "turn.stop": {
    kind: "change",
    input: Change,
    output: Nothing,
    errors: ["request-id-reused", "not-found", "nothing-running"],
  },
  /** Carries on a session that is paused: its turn, or the prompts that wait. */
  "turn.resume": {
    kind: "change",
    input: Change,
    output: Nothing,
    errors: ["request-id-reused", "not-found", "not-paused"],
  },
  "subagent.stop": {
    kind: "change",
    input: Change.extend({ subagentId: z.string().min(1) }),
    output: Nothing,
    errors: ["request-id-reused", "not-found", "nothing-running", "not-supported"],
  },

  "permission.answer": {
    kind: "change",
    input: Answer.extend({
      answer: z.enum(["allow", "deny"]),
      reason: z.string().optional(),
      /** With `allow`: do this in place of what was asked for. */
      input: z.unknown().optional(),
    }),
    output: Nothing,
    errors: ["request-id-reused", ...ANSWER_ERRORS],
  },
  /** Approving a plan also changes the session from `plan` to `ask`, with an event that says so. */
  "plan.answer": {
    kind: "change",
    input: Answer.extend({ answer: z.enum(["approve", "deny"]), reason: z.string().optional() }),
    output: Nothing,
    errors: ["request-id-reused", ...ANSWER_ERRORS],
  },
  "question.answer": {
    kind: "change",
    /** One answer for each question, by the question's text. */
    input: Answer.extend({ answers: z.record(z.string(), z.string()) }),
    output: Nothing,
    errors: ["request-id-reused", ...ANSWER_ERRORS],
  },
  "server.answer": {
    kind: "change",
    /** Without `answers`, it declines. */
    input: Answer.extend({ answers: z.record(z.string(), z.string()).optional() }),
    output: Nothing,
    errors: ["request-id-reused", ...ANSWER_ERRORS],
  },
} as const satisfies Record<string, Operation>;

export type SeenLimit = z.infer<typeof SeenLimit>;
export type LoopbackName = keyof typeof LOOPBACK;
/** What the caller writes: a field with a default can be left out. */
export type LoopbackInput<Name extends LoopbackName> = z.input<(typeof LOOPBACK)[Name]["input"]>;
/** What the runner receives, with the defaults filled in. */
export type LoopbackRequest<Name extends LoopbackName> = z.output<(typeof LOOPBACK)[Name]["input"]>;
export type LoopbackOutput<Name extends LoopbackName> = z.output<(typeof LOOPBACK)[Name]["output"]>;

/**
 * What a runner tells the program that started it, as one line of JSON in the
 * pipe between them. It is the only place the secret is ever written.
 */
export const RunnerStart = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("ready"),
    /** On 127.0.0.1, and another one each time. */
    port: z.number().int().positive().max(65_535),
    /** For the `authorization` header of every request, after `Bearer `. */
    secret: z.string().min(1),
  }),
  z.object({ state: z.literal("failed"), error: ErrorInfo }),
]);

export type RunnerStart = z.infer<typeof RunnerStart>;
