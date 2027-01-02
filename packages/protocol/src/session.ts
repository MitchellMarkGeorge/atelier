import { z } from "zod";

import { PermissionMode, SessionState } from "./event.ts";
import { PromptId, SessionId, TurnId } from "./id.ts";

/**
 * What a session is doing now, which is the dot on its row.
 *
 * - `idle`: nothing is running and nothing is waiting.
 * - `working`: the agent has a turn.
 * - `asking`: the turn waits for an answer from a person.
 * - `paused`: nothing runs until a person says so. Either the turn was cut off and waits to be
 *   carried on or stopped (`turnId` is set), or a turn failed and the prompts behind it wait.
 */
export const Activity = z.enum(["idle", "working", "asking", "paused"]);

/** A session as a list shows it. It can hold private things, so it stays on the computer. */
export const Session = z.object({
  id: SessionId,
  title: z.string(),
  state: SessionState,
  activity: Activity,
  /** The short name of the agent. */
  agent: z.string().min(1),
  /** The folder the agent works in. */
  folder: z.string().min(1),
  permissions: PermissionMode,
  /** What went wrong, in the failing program's own words. It may name folders and accounts. */
  problem: z.string().optional(),
  /** The turn that is running, or paused. */
  turnId: TurnId.optional(),
  /** The `seq` of its newest event. */
  lastSeq: z.number().int().nonnegative(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

/** A prompt the agent does not have yet. */
export const QueuedPrompt = z.object({
  id: PromptId,
  sessionId: SessionId,
  text: z.string(),
  queuedAt: z.number().int().nonnegative(),
});

export type Activity = z.infer<typeof Activity>;
export type Session = z.infer<typeof Session>;
export type QueuedPrompt = z.infer<typeof QueuedPrompt>;
