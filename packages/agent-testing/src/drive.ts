import type { AgentAdapter, AgentSession, StartOptions } from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";

/** The probe could not ask its question, so it says nothing about the agent. */
export class Inconclusive extends Error {}

type Of<T extends AgentEvent["type"]> = Extract<AgentEvent, { type: T }>;

export interface Driven {
  readonly session: AgentSession;
  /** Every event since the session started. */
  readonly events: AgentEvent[];
  /** The events of one kind so far. */
  all<T extends AgentEvent["type"]>(type: T): Array<Of<T>>;
  /** The agent's own id for the conversation. */
  id(): string;
  /** Sends a prompt and waits for the turn to end. Gives the turn's events and text. */
  turn(prompt: string): Promise<Turn>;
  /** Waits until `check` is true. False when it did not become true in time. */
  until(check: () => boolean, seconds?: number): Promise<boolean>;
}

export interface Turn {
  readonly events: AgentEvent[];
  /** What the agent itself wrote, without what its helpers wrote. */
  readonly text: string;
  readonly end: Of<"turn.ended">;
}

/** Waits until `check` is true, looking often, for at most `seconds`. */
export async function until(check: () => boolean, seconds = 60): Promise<boolean> {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return check();
}

export interface DriveOptions extends StartOptions {
  /** Answers requests, plans and questions. Without it every request is allowed. */
  readonly onEvent?: (event: AgentEvent, session: AgentSession) => void;
  readonly turnSeconds?: number;
}

/** Starts a session, runs `use` with it, and always stops it again. */
export async function drive<T>(
  adapter: AgentAdapter,
  options: DriveOptions,
  use: (driven: Driven) => Promise<T>,
): Promise<T> {
  const { onEvent, turnSeconds = 120, ...start } = options;
  const session = await adapter.start(start);
  const events: AgentEvent[] = [];
  session.onEvent((event) => {
    events.push(event);
    if (onEvent !== undefined) onEvent(event, session);
    else if (event.type === "permission.request") {
      session.decide(event.requestId, { kind: "allow" });
    }
  });

  const all: Driven["all"] = (type) =>
    events.filter((event): event is Of<typeof type> => event.type === type);
  const driven: Driven = {
    session,
    events,
    all,
    until,
    id() {
      const started = all("session.started")[0];
      if (started === undefined) throw new Inconclusive("The session never said it had started.");
      return started.agentSessionId;
    },
    async turn(prompt) {
      const from = events.length;
      const ended = () =>
        events.slice(from).find((event): event is Of<"turn.ended"> => event.type === "turn.ended");
      session.prompt(prompt);
      await until(() => ended() !== undefined, turnSeconds);
      const end = ended();
      if (end === undefined) {
        throw new Inconclusive(`The turn did not end in ${turnSeconds} seconds.`);
      }
      // A turn that failed was never carried out, so it is no answer to any question.
      if (end.outcome === "failed") {
        throw new Inconclusive(`The turn failed: ${end.reason ?? "no reason given"}.`);
      }
      const turn = events.slice(from);
      return {
        events: turn,
        end,
        text: turn
          .flatMap((event) =>
            event.type === "message" && event.parentToolCallId === undefined ? [event.text] : [],
          )
          .join("\n"),
      };
    },
  };

  try {
    return await use(driven);
  } finally {
    await session.stop();
  }
}
