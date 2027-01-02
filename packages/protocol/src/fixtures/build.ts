import { asEvent, bodySize } from "../event.ts";
import type { Author, EventBody, EventType, SessionEvent } from "../event.ts";
import { idFrom } from "../id.ts";
import type { Id, IdKind, SessionId, TurnId } from "../id.ts";

/** 2 January 2027, 09:00 UTC. Every example starts here. */
export const EXAMPLE_START = Date.UTC(2027, 0, 2, 9);

/** An id that is the same each time, for examples and for tests that compare. */
export function exampleId<Kind extends IdKind>(
  kind: Kind,
  number: number,
  time: number = EXAMPLE_START,
): Id<Kind> {
  return idFrom(kind, time, String(number));
}

export const YOU: Author = { kind: "person", id: exampleId("person", 1) };
export const CLAUDE: Author = { kind: "agent", agent: "claude" };
export const ATELIER: Author = { kind: "atelier" };

export interface Step<Type extends EventType = EventType> {
  readonly type: Type;
  readonly body: EventBody<Type>;
  readonly author: Author;
  readonly turnId?: TurnId;
  /** Seconds after the event before it. One when left out. */
  readonly after?: number;
}

/** Gives each step the header it would have been saved with. */
export function exampleSession(sessionId: SessionId, steps: readonly Step[]): SessionEvent[] {
  let time = EXAMPLE_START;
  return steps.map((step, index) => {
    time += (step.after ?? 1) * 1000;
    return asEvent({
      id: exampleId("event", index + 1, time),
      sessionId,
      seq: index + 1,
      time,
      author: step.author,
      ...(step.turnId === undefined ? {} : { turnId: step.turnId }),
      type: step.type,
      sizes: { body: bodySize(step.body) },
      body: step.body,
    });
  });
}
