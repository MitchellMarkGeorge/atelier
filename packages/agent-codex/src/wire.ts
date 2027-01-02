import { z } from "zod";

import { maybe } from "./maybe.ts";

/**
 * The parts of the app-server's messages that the adapter reads. Codex's own
 * types come from `codex app-server generate-ts`; these name only what is
 * used, and leave everything else alone, so a new field never breaks a turn.
 */

export const Turn = z.looseObject({
  id: z.string(),
  status: z.string().optional(),
  error: maybe(z.looseObject({ message: maybe(z.string()) })),
  items: maybe(z.array(z.unknown())),
});

export const Thread = z.looseObject({
  id: z.string(),
  cwd: maybe(z.string()),
  name: maybe(z.string()),
  preview: maybe(z.string()),
  updatedAt: maybe(z.number()),
});

export const Opened = z.looseObject({ thread: Thread, model: maybe(z.string()) });
export const Started = z.looseObject({ turn: Turn });
export const Page = <T extends z.ZodType>(entry: T) =>
  z.looseObject({ data: z.array(entry), nextCursor: maybe(z.string()) });

/** What every notification about a thread carries. */
export const About = z.looseObject({
  threadId: z.string().optional(),
  turn: Turn.optional(),
  item: z.unknown().optional(),
});

export const Failure = z.looseObject({
  error: maybe(z.looseObject({ message: maybe(z.string()) })),
  willRetry: z.boolean().optional(),
});

export const Initialized = z.looseObject({ userAgent: maybe(z.string()) });

export const AccountRead = z.looseObject({
  account: maybe(
    z.looseObject({
      type: z.string(),
      email: maybe(z.string()),
      planType: maybe(z.string()),
      workspaceName: maybe(z.string()),
    }),
  ),
});

/** Codex asks the app to allow a command or a file change. Hooks answer first, so this is rare. */
export const ApprovalAsked = z.looseObject({
  itemId: z.string().optional(),
  threadId: z.string().optional(),
  command: maybe(z.string()),
  reason: maybe(z.string()),
});

export const QuestionsAsked = z.looseObject({
  questions: z.array(
    z.looseObject({
      id: z.string(),
      question: z.string(),
      options: maybe(z.array(z.looseObject({ label: z.string() }))),
    }),
  ),
});

/** A prompt the person wrote, as a saved thread keeps it. */
export const UserMessage = z.looseObject({
  type: z.literal("userMessage"),
  content: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })),
});

/** A command Codex still has running for a thread. */
export const Terminal = z.looseObject({ processId: z.string() });
