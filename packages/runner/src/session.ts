import { stat } from "node:fs/promises";

import type { AgentAdapter, AgentSession, Decision, StartOptions } from "@atelier/agent-core";
import { AgentEvent, RequestError, asEvent, bodySize, isEventType, newId } from "@atelier/protocol";
import type {
  Activity,
  Author,
  EventBody,
  EventType,
  PermissionMode,
  PersonId,
  QueuedPrompt,
  RequestId,
  SeenLimit,
  Session,
  SessionEvent,
  SessionState,
} from "@atelier/protocol";

import { Lane } from "./lane.ts";
import { StoreConflict } from "./store.ts";
import type { Change, OpenAsk, PersonAnswer, SavedSession, Store, Turn } from "./store.ts";
import { cutOutput, sameText } from "./text.ts";

/** After this many crashes in one turn it waits for a person. */
export const MAX_CRASHES = 3;
/** How long an agent gets to stop by itself before its program is ended. */
const STOP_MS = 10_000;
/** An agent with nothing to do is ended after this long. Its conversation is carried on in a new one. */
const IDLE_MS = 10 * 60_000;

const CARRY_ON =
  "You were cut off while you worked on my last message, and have just been started again. " +
  "A command that was running may have finished, or may still be running. " +
  "Check what is already done, then carry on from there.";

/** Something that happened in a session, for whoever is looking. */
export type Notice =
  | {
      readonly kind: "saved";
      readonly session: Session;
      readonly events: readonly SessionEvent[];
    }
  | {
      readonly kind: "limits";
      readonly agent: string;
      readonly limits: readonly SeenLimit[];
    }
  | {
      readonly kind: "live";
      readonly sessionId: Session["id"];
      readonly turnId: NonNullable<Session["turnId"]>;
      readonly event: Extract<AgentEvent, { type: "tool.output" | "subagent.progress" }>;
    };

/** Rules for how an agent is started, on top of the session's own folder and permissions. */
export type StartRules = Omit<StartOptions, "folder" | "permissions" | "resume" | "fork" | "from">;

/** What a session's worker needs from the runner. */
export interface Surroundings {
  readonly store: Store;
  readonly person: PersonId;
  readonly now: () => number;
  readonly agent: (id: string) => AgentAdapter | undefined;
  readonly rules: (session: SavedSession) => Promise<StartRules>;
  /** Keeps what the agent said of the person's plan. */
  readonly limit: (agent: string, limit: Omit<SeenLimit, "seenAt">) => void;
  readonly notify: (notice: Notice) => void;
  readonly log: (line: string) => void;
}

/** An event before it has a place in the session. */
type Draft = {
  [Type in EventType]: {
    readonly type: Type;
    readonly body: EventBody<Type>;
    readonly author: Author;
    /** Left out, it is part of the turn the session is on. */
    readonly turnId?: Turn["id"] | null;
  };
}[EventType];

type AskType = OpenAsk["type"];

/** What is saved about an answer. */
export type AnswerDraft = Extract<Draft, { type: (typeof ASKS)[AskType] }>;

/** The receipt of the request that asks for a change, without its reply. */
export interface Asked {
  readonly requestId: RequestId;
  readonly fingerprint: string;
}

const ATELIER: Author = { kind: "atelier" };

/** A question's answer, by the event that asks. */
const ASKS = {
  "permission.request": "permission.answered",
  "plan.proposed": "plan.answered",
  "question.asked": "question.answered",
  "server.asked": "server.answered",
} as const satisfies Record<OpenAsk["type"], EventType>;

type AskEvent = Extract<AgentEvent, { type: AskType }>;

function isAsk(event: AgentEvent): event is AskEvent {
  return Object.hasOwn(ASKS, event.type);
}

/** What is asked, without what is different each time it is asked. */
function about(event: AskEvent): string {
  switch (event.type) {
    case "permission.request":
      return sameText([event.type, event.tool, event.input, event.subagentId ?? null]);
    case "plan.proposed":
      return sameText([event.type, event.plan]);
    case "question.asked":
      return sameText([event.type, event.questions]);
    default:
      return sameText([event.type, event.server, event.message, event.form ?? null]);
  }
}

/** An agent's event before it has a place. */
interface Heard {
  readonly type: EventType;
  readonly body: unknown;
  readonly author: Author;
  readonly turnId?: undefined;
}

function heard(event: AgentEvent, author: Author): Heard {
  const { type, ...body } = event;
  if (!isEventType(type)) throw new Error(`An agent's ${type} is not an event to save.`);
  return { type, body, author };
}

function activity(session: SavedSession): Activity {
  const { turn, asks } = session;
  if (turn?.phase !== "paused" && asks.length > 0) return "asking";
  if (turn === undefined) return session.queueHeld === true ? "paused" : "idle";
  return turn.phase === "paused" ? "paused" : "working";
}

/** A session as a list shows it. */
export function shown(session: SavedSession): Session {
  const { agentSessionId: _, turn, asks: __, queueHeld: ___, ...rest } = session;
  return {
    ...rest,
    activity: activity(session),
    ...(turn === undefined ? {} : { turnId: turn.id }),
  };
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * What the agent is told of the mode the person chose. `skip` is never used:
 * a risky action asks in every mode, and an agent that skips never asks.
 *
 * Allowing commands needs something that can tell a risky one, which comes
 * with the rules for actions (workstream 6). Until then everything counts as
 * one that cannot be told, so commands ask there too.
 */
const AGENT_PERMISSIONS = {
  ask: "ask",
  edits: "edits",
  commands: "edits",
  plan: "plan",
} as const satisfies Record<PermissionMode, StartOptions["permissions"]>;

/** The agent's program while it runs. */
interface Live {
  readonly agent: AgentSession;
  /** Helpers that work on after the turn that started them. */
  readonly helpers: Set<string>;
  /** The plan had no room left, as far as the agent last said. */
  limited: boolean;
  idle?: NodeJS.Timeout;
  stop?: NodeJS.Timeout;
}

/**
 * Looks after one session. Everything happens in its lane, one thing at a
 * time, and each change follows the same order: it is saved, then those who
 * look are told, then the agent is. What is saved says what should be running,
 * so after a crash `pickUp` only has to compare the two.
 */
export class SessionWorker {
  readonly #around: Surroundings;
  readonly #lane = new Lane();
  #session: SavedSession;
  #live: Live | undefined;
  #closing = false;

  constructor(around: Surroundings, session: SavedSession) {
    this.#around = around;
    this.#session = session;
  }

  get session(): SavedSession {
    return this.#session;
  }

  /** Runs a change that someone asked for, then starts what it makes possible. */
  #change<Reply>(task: () => Promise<Reply>): Promise<Reply> {
    return this.#lane.run(async () => {
      if (this.#closing) throw new RequestError("internal", "The runner is stopping.");
      return task();
    });
  }

  /** Runs something nobody waits for. */
  #later(task: () => Promise<void>): void {
    void this.#lane
      .run(async () => {
        if (!this.#closing) await task();
      })
      .catch((error: unknown) => {
        this.#around.log(`Session ${this.#session.id}: ${message(error)}`);
      });
  }

  /** Reads something between two changes, so what is read belongs together. */
  look<Result>(task: () => Promise<Result>): Promise<Result> {
    return this.#lane.run(task);
  }

  // Saving

  async #save(
    drafts: readonly (Draft | Heard)[],
    next: SavedSession,
    more: Pick<Change, "queued" | "changed" | "unqueued" | "receipt"> = {},
  ): Promise<void> {
    const after = this.#session.lastSeq;
    const time = this.#around.now();
    const turnId = (next.turn ?? this.#session.turn)?.id;
    const events = drafts.map((draft, index): SessionEvent => {
      // What comes back from a store is plain JSON, so that is what is sent out too.
      const body: unknown = JSON.parse(JSON.stringify(draft.body));
      const turn = draft.turnId === undefined ? turnId : (draft.turnId ?? undefined);
      return asEvent({
        id: newId("event", time),
        sessionId: next.id,
        seq: after + index + 1,
        time,
        author: draft.author,
        ...(turn === undefined ? {} : { turnId: turn }),
        type: draft.type,
        sizes: { body: bodySize(body) },
        body,
      });
    });
    const session = {
      ...next,
      lastSeq: after + events.length,
      updatedAt: events.length === 0 ? next.updatedAt : time,
    };
    try {
      await this.#around.store.commit({ session, after, events, ...more });
    } catch (error) {
      if (error instanceof StoreConflict) throw error;
      this.#around.log(`Session ${next.id} could not be saved: ${message(error)}`);
      throw new RequestError("storage-failed");
    }
    this.#session = session;
    this.#around.notify({ kind: "saved", session: shown(session), events });
  }

  #receipt(asked: Asked, reply: unknown): Pick<Change, "receipt"> {
    return { receipt: { ...asked, reply, time: this.#around.now() } };
  }

  get #you(): Author {
    return { kind: "person", id: this.#around.person };
  }

  get #agentAuthor(): Author {
    return { kind: "agent", agent: this.#session.agent };
  }

  #queue(): Promise<readonly QueuedPrompt[]> {
    return this.#around.store.queue(this.#session.id);
  }

  // What a person can ask for

  /** Saves a session that is new. */
  create(asked: Asked, prompt: string | undefined) {
    return this.#change(async () => {
      const { title, agent, permissions } = this.#session;
      const queued = prompt === undefined ? [] : [this.#newPrompt(prompt)];
      const reply = {
        session: shown({
          ...this.#session,
          lastSeq: 1 + queued.length,
          updatedAt: this.#around.now(),
        }),
        ...(queued[0] === undefined ? {} : { promptId: queued[0].id }),
      };
      await this.#save(
        [
          {
            type: "session.created",
            body: { title, agent, permissions },
            author: this.#you,
          },
          ...queued.map((entry) => this.#promptQueued(entry)),
        ],
        this.#session,
        { queued, ...this.#receipt(asked, reply) },
      );
      this.#later(() => this.#advance());
      return reply;
    });
  }

  #newPrompt(text: string): QueuedPrompt {
    const queuedAt = this.#around.now();
    return { id: newId("prompt", queuedAt), sessionId: this.#session.id, text, queuedAt };
  }

  #promptQueued(prompt: QueuedPrompt): Draft {
    return {
      type: "prompt.queued",
      body: { promptId: prompt.id, text: prompt.text },
      author: this.#you,
      turnId: null,
    };
  }

  rename(asked: Asked, title: string) {
    return this.#change(async () => {
      const next = { ...this.#session, title };
      const draft = { type: "session.renamed", body: { title }, author: this.#you } as const;
      return this.#saveRow(asked, [{ ...draft, turnId: null }], next);
    });
  }

  setPermissions(asked: Asked, permissions: PermissionMode) {
    return this.#change(async () => {
      if (permissions === this.#session.permissions) return this.#saveRow(asked, [], this.#session);
      const reply = await this.#saveRow(asked, [this.#permissionsChanged(permissions, this.#you)], {
        ...this.#session,
        permissions,
      });
      this.#passPermissions();
      return reply;
    });
  }

  #permissionsChanged(permissions: PermissionMode, author: Author): Draft {
    return { type: "session.permissions-changed", body: { permissions }, author };
  }

  /** Tells a running agent what is saved. One that does not take it is started again with it. */
  #passPermissions(): void {
    const live = this.#live;
    if (live === undefined) return;
    live.agent
      .setPermissions(AGENT_PERMISSIONS[this.#session.permissions])
      .catch((error: unknown) => {
        this.#around.log(`The agent did not take the new permissions: ${message(error)}`);
        this.#later(async () => {
          if (this.#live !== live) return;
          await this.#endAgent();
          await this.#pickUp("restart");
        });
      });
  }

  /** Saves a change whose reply is the session as it is after it. */
  async #saveRow(asked: Asked, drafts: readonly Draft[], next: SavedSession) {
    const session = shown({
      ...next,
      lastSeq: this.#session.lastSeq + drafts.length,
      updatedAt: drafts.length === 0 ? next.updatedAt : this.#around.now(),
    });
    await this.#save(drafts, next, this.#receipt(asked, { session }));
    return { session };
  }

  setState(asked: Asked, state: Extract<SessionState, "active" | "archived">) {
    return this.#change(async () => {
      const { turn, asks, queueHeld: _, problem: __, ...rest } = this.#session;
      if (rest.state === state) return this.#saveRow(asked, [], this.#session);
      // Putting a session away or bringing it back never starts an agent by itself.
      const held = (await this.#queue()).length > 0 ? { queueHeld: true } : {};
      const ended: Draft[] = asks.map((ask) => closed(ask, "agent-stopped"));
      if (turn !== undefined) ended.push(this.#turnEnded({ outcome: "interrupted" }));
      const reply = await this.#saveRow(
        asked,
        [
          ...ended,
          { type: "session.state-changed", body: { state }, author: this.#you, turnId: null },
        ],
        { ...rest, ...held, asks: [], state },
      );
      await this.#endAgent();
      return reply;
    });
  }

  send(asked: Asked, text: string) {
    return this.#change(async () => {
      if (this.#session.state === "archived") throw new RequestError("session-archived");
      const prompt = this.#newPrompt(text);
      const reply = { promptId: prompt.id };
      const { queueHeld: _, ...next } = this.#session;
      await this.#save([this.#promptQueued(prompt)], next, {
        queued: [prompt],
        ...this.#receipt(asked, reply),
      });
      this.#later(() => this.#advance());
      return reply;
    });
  }

  async #waiting(promptId: QueuedPrompt["id"]): Promise<void> {
    if (this.#session.turn?.promptId === promptId) throw new RequestError("prompt-started");
    const queue = await this.#queue();
    if (!queue.some((prompt) => prompt.id === promptId)) throw new RequestError("not-found");
  }

  changePrompt(asked: Asked, promptId: QueuedPrompt["id"], text: string) {
    return this.#change(async () => {
      await this.#waiting(promptId);
      await this.#save(
        [{ type: "prompt.changed", body: { promptId, text }, author: this.#you, turnId: null }],
        this.#session,
        { changed: [{ id: promptId, text }], ...this.#receipt(asked, {}) },
      );
      return {};
    });
  }

  removePrompt(asked: Asked, promptId: QueuedPrompt["id"]) {
    return this.#change(async () => {
      await this.#waiting(promptId);
      const { queueHeld, ...rest } = this.#session;
      const last = (await this.#queue()).length === 1;
      await this.#save(
        [{ type: "prompt.removed", body: { promptId }, author: this.#you, turnId: null }],
        queueHeld === true && !last ? { ...rest, queueHeld } : rest,
        { unqueued: [promptId], ...this.#receipt(asked, {}) },
      );
      return {};
    });
  }

  stopTurn(asked: Asked) {
    return this.#change(async () => {
      const { turn } = this.#session;
      if (turn === undefined) throw new RequestError("nothing-running");
      const live = this.#live;
      if (live === undefined || turn.phase === "paused") {
        // No agent has it, so there is nothing to wait for.
        const { turn: _, problem: __, ...next } = this.#session;
        await this.#save(
          [
            { type: "turn.stop-requested", body: {}, author: this.#you },
            ...next.asks.map((ask) => closed(ask, "turn-ended")),
            this.#turnEnded({ outcome: "interrupted" }),
          ],
          { ...next, asks: [] },
          this.#receipt(asked, {}),
        );
        this.#later(() => this.#advance());
        return {};
      }
      if (turn.phase === "stopping") {
        await this.#save([], this.#session, this.#receipt(asked, {}));
        return {};
      }
      const { asks } = this.#session;
      await this.#save(
        [
          { type: "turn.stop-requested", body: {}, author: this.#you },
          ...asks.map((ask) => closed(ask, "turn-ended")),
        ],
        { ...this.#session, turn: { ...turn, phase: "stopping" }, asks: [] },
        this.#receipt(asked, {}),
      );
      // A helper in the background is not stopped with the turn, so it must not be left waiting.
      for (const ask of asks)
        this.#tell(live, ask, { kind: "deny", reason: "The turn was stopped." });
      // Not waited for: the agent's own events say when it has stopped.
      live.agent.interrupt().catch((error: unknown) => {
        this.#around.log(`The agent did not take the stop: ${message(error)}`);
      });
      live.stop = setTimeout(() => {
        this.#later(async () => {
          if (this.#live !== live || this.#session.turn?.id !== turn.id) return;
          await this.#finish({ outcome: "interrupted" });
          await this.#endAgent();
        });
      }, STOP_MS);
      return {};
    });
  }

  resume(asked: Asked) {
    return this.#change(async () => {
      const { turn, queueHeld, ...rest } = this.#session;
      if (turn === undefined) {
        if (queueHeld !== true || rest.state === "archived") throw new RequestError("not-paused");
        await this.#save([], rest, this.#receipt(asked, {}));
        this.#later(() => this.#advance());
        return {};
      }
      // A turn with no agent and no question is stuck, which can follow a disk that was full.
      const stuck = this.#live === undefined && this.#session.asks.length === 0;
      if (turn.phase !== "paused" && !stuck) throw new RequestError("not-paused");
      await this.#save(
        [
          {
            type: "turn.resumed",
            body: { reason: "asked", crashes: turn.crashes },
            author: this.#you,
          },
        ],
        // The person has looked at it, so it gets its chances again.
        { ...this.#session, turn: { ...turn, phase: "running", crashes: 0 } },
        this.#receipt(asked, {}),
      );
      this.#later(() => this.#drive());
      return {};
    });
  }

  stopHelper(asked: Asked, subagentId: string) {
    return this.#change(async () => {
      const agent = this.#around.agent(this.#session.agent);
      if (agent?.capabilities().stopSubagent !== true) throw new RequestError("not-supported");
      const live = this.#live;
      if (live?.helpers.has(subagentId) !== true) throw new RequestError("nothing-running");
      await this.#save([], this.#session, this.#receipt(asked, {}));
      live.agent.stopSubagent(subagentId).catch((error: unknown) => {
        this.#around.log(`The helper did not stop: ${message(error)}`);
      });
      return {};
    });
  }

  /** Saves an answer as `saved`, then gives `answer` to the agent. */
  answer(asked: Asked, type: AskType, saved: AnswerDraft, answer: PersonAnswer) {
    return this.#change(async () => {
      const { turn } = this.#session;
      const ask = this.#session.asks.find((open) => open.requestId === saved.body.requestId);
      if (ask?.type !== type) throw new RequestError("already-answered");
      const asks = this.#session.asks.filter((open) => open !== ask);
      const live = this.#live;
      const receipt = this.#receipt(asked, {});
      // An approved plan is there to be carried out, so the agent stops planning and asks.
      const approved =
        type === "plan.proposed" && answer.kind === "allow" && this.#session.permissions === "plan";
      const permissions = approved ? "ask" : this.#session.permissions;
      const moved = approved ? [this.#permissionsChanged(permissions, ATELIER)] : [];
      if (live === undefined && turn !== undefined) {
        // The agent that asked is gone. The answer is kept for when the next one asks the same.
        const given = [...turn.given, { about: ask.about, answer }];
        await this.#save(
          [saved, ...moved],
          { ...this.#session, asks, permissions, turn: { ...turn, given } },
          receipt,
        );
        if (asks.length === 0) this.#later(() => this.#pickUp("answered"));
        return {};
      }
      await this.#save([saved, ...moved], { ...this.#session, asks, permissions }, receipt);
      if (live !== undefined) this.#tell(live, ask, answer);
      if (moved.length > 0) this.#passPermissions();
      return {};
    });
  }

  #tell(live: Live, ask: Pick<OpenAsk, "type" | "requestId">, answer: PersonAnswer): void {
    try {
      switch (ask.type) {
        case "permission.request":
        case "plan.proposed":
          live.agent.decide(ask.requestId, decision(answer));
          break;
        case "question.asked":
          // A question cannot be declined, only turned down with a reason.
          if (answer.kind === "answers") live.agent.answer(ask.requestId, answer.answers ?? {});
          else live.agent.decide(ask.requestId, decision(answer));
          break;
        case "server.asked":
          live.agent.answerServer(
            ask.requestId,
            answer.kind === "answers" ? answer.answers : undefined,
          );
          break;
      }
    } catch (error) {
      // The agent stopped asking in the meantime. Its own events say how it went on.
      this.#around.log(`The agent did not take an answer: ${message(error)}`);
    }
  }

  // Running the agent

  /** Called once when the runner starts: carries on what was cut off. */
  open(): void {
    this.#later(async () => {
      if (this.#session.turn !== undefined) {
        await this.#pickUp(this.#session.turn.atRest === true ? "restart" : "crash");
        return;
      }
      const { asks } = this.#session;
      if (asks.length > 0) {
        // Only a helper's question outlives a turn, and the helper is gone.
        await this.#save(
          asks.map((ask) => closed(ask, "agent-stopped")),
          { ...this.#session, asks: [] },
        );
      }
      await this.#advance();
    });
  }

  /** Starts the next prompt, when there is one and nothing is in its way. */
  async #advance(): Promise<void> {
    const { state, turn, queueHeld } = this.#session;
    if (state === "archived" || turn !== undefined || queueHeld === true) return;
    const [prompt] = await this.#queue();
    if (prompt === undefined) {
      this.#startIdle();
      return;
    }
    const next: Turn = {
      id: newId("turn", this.#around.now()),
      promptId: prompt.id,
      text: prompt.text,
      phase: "running",
      crashes: 0,
      reached: false,
      given: [],
    };
    await this.#save(
      [{ type: "turn.started", body: { promptId: prompt.id }, author: ATELIER }],
      { ...this.#session, turn: next },
      { unqueued: [prompt.id] },
    );
    await this.#drive();
  }

  /** Gives the turn to the agent, in a new program when none is running. */
  async #drive(): Promise<void> {
    const { turn, agentSessionId } = this.#session;
    if (turn?.phase !== "running") return;
    try {
      this.#live ??= await this.#startAgent();
    } catch (error) {
      const code = error instanceof RequestError ? error.code : "agent-failed";
      await this.#save(
        [
          { type: "error", body: { error: new RequestError(code).info() }, author: ATELIER },
          {
            type: "turn.paused",
            body: { reason: "agent-failed", crashes: turn.crashes },
            author: ATELIER,
          },
        ],
        { ...this.#session, problem: message(error), turn: { ...turn, phase: "paused" } },
      );
      return;
    }
    clearTimeout(this.#live.idle);
    this.#live.limited = false;
    this.#live.agent.prompt(turn.reached && agentSessionId !== undefined ? CARRY_ON : turn.text);
  }

  async #startAgent(): Promise<Live> {
    const { agent: name, folder, permissions, agentSessionId } = this.#session;
    const adapter = this.#around.agent(name);
    if (adapter === undefined) throw new RequestError("agent-missing");
    if (!(await isFolder(folder))) throw new RequestError("folder-missing");
    const agent = await adapter.start({
      ...(await this.#around.rules(this.#session)),
      folder,
      permissions: AGENT_PERMISSIONS[permissions],
      ...(agentSessionId === undefined ? {} : { resume: agentSessionId }),
    });
    const live: Live = { agent, helpers: new Set(), limited: false };
    agent.onEvent((event) => {
      this.#later(async () => {
        // What a program says after it was given up on is no longer part of the session.
        if (this.#live !== live) return;
        // An adapter is other code. An event it got wrong would be saved for good, so it is left out.
        const checked = AgentEvent.safeParse(event);
        if (!checked.success) {
          this.#around.log(`The agent's adapter reported a ${event.type} that is not right.`);
          return;
        }
        try {
          await this.#hear(live, checked.data);
        } catch (error) {
          await this.#lost(error);
        }
      });
    });
    return live;
  }

  /** The agent did something that could not be saved, so it may not go on. */
  async #lost(error: unknown): Promise<void> {
    this.#around.log(`The agent was stopped, because its work is not saved: ${message(error)}`);
    await this.#endAgent();
    const { turn } = this.#session;
    if (turn === undefined) return;
    // Only in memory. What is saved still says the turn runs, so a restart picks it up.
    this.#session = { ...this.#session, turn: { ...turn, phase: "paused" } };
    this.#around.notify({ kind: "saved", session: shown(this.#session), events: [] });
  }

  async #hear(live: Live, event: AgentEvent): Promise<void> {
    const author = this.#agentAuthor;
    const session = this.#reached();
    const { turn } = session;
    switch (event.type) {
      case "tool.output":
      case "subagent.progress":
        if (turn !== undefined) {
          this.#around.notify({ kind: "live", sessionId: session.id, turnId: turn.id, event });
        }
        return;
      case "rate-limit": {
        // About the person and not the session, so it is not saved with one.
        const { type: _, ...limit } = event;
        live.limited = limit.status === "rejected";
        this.#around.limit(session.agent, limit);
        return;
      }
      case "usage": {
        const { type, costUsd: _, ...body } = event;
        await this.#save([{ type, body, author }], session);
        return;
      }
      case "session.started": {
        const { type: _, agentSessionId, folder: __, permissionMode: ___, ...body } = event;
        await this.#save([{ type: "agent.started", body, author }], { ...session, agentSessionId });
        return;
      }
      case "turn.ended": {
        if (turn === undefined) return;
        if (event.died === true) {
          this.#live = undefined;
          clearTimeout(live.stop);
          await this.#pickUp("crash", event.reason);
          return;
        }
        const { type: _, died: __, ...body } = event;
        const limited = live.limited && body.outcome === "failed";
        await this.#finish({ ...body, ...(limited ? { limited } : {}) });
        return;
      }
      case "tool.result": {
        const { type, ...body } = event;
        await this.#save([{ type, body: { ...body, ...cutOutput(body.output) }, author }], session);
        return;
      }
      case "subagent.started":
        live.helpers.add(event.subagentId);
        break;
      case "subagent.ended":
        live.helpers.delete(event.subagentId);
        break;
      default:
        break;
    }
    if (isAsk(event)) {
      await this.#asked(live, event, session);
      return;
    }
    await this.#save([heard(event, author)], session);
  }

  /** The session, with its turn marked as one the agent has. */
  #reached(): SavedSession {
    const { turn } = this.#session;
    if (turn === undefined || turn.reached) return this.#session;
    return { ...this.#session, turn: { ...turn, reached: true } };
  }

  async #asked(live: Live, event: AskEvent, session: SavedSession): Promise<void> {
    const { turn } = session;
    const ask = {
      type: event.type,
      requestId: event.requestId,
      about: about(event),
      fromHelper: event.type === "permission.request" && event.subagentId !== undefined,
    };
    const given = turn?.given.find((entry) => entry.about === ask.about);
    if (turn !== undefined && given !== undefined) {
      // A person answered exactly this before the last agent died. It counts once.
      const rest = turn.given.filter((entry) => entry !== given);
      await this.#save([], { ...session, turn: { ...turn, given: rest } });
      this.#tell(live, ask, given.answer);
      return;
    }
    if (turn?.phase === "stopping") {
      this.#tell(live, ask, { kind: "deny", reason: "The turn was stopped." });
      return;
    }
    await this.#save([heard(event, this.#agentAuthor)], {
      ...session,
      asks: [...session.asks, ask],
    });
  }

  #turnEnded(body: EventBody<"turn.ended">): Draft {
    return {
      type: "turn.ended",
      body,
      author: this.#live === undefined ? ATELIER : this.#agentAuthor,
    };
  }

  async #finish(body: EventBody<"turn.ended">): Promise<void> {
    const { turn, asks, problem: _, ...rest } = this.#session;
    if (turn === undefined) return;
    clearTimeout(this.#live?.stop);
    const over = asks.filter((ask) => !ask.fromHelper || this.#live === undefined);
    const outcome = turn.phase === "stopping" ? "interrupted" : body.outcome;
    // After a failure the prompts behind it wait. Most likely they would fail too, one by one.
    const held = outcome === "failed" && (await this.#queue()).length > 0;
    await this.#save(
      [...over.map((ask) => closed(ask, "turn-ended")), this.#turnEnded({ ...body, outcome })],
      {
        ...rest,
        asks: asks.filter((ask) => !over.includes(ask)),
        ...(held ? { queueHeld: true } : {}),
      },
    );
    this.#later(() => this.#advance());
  }

  /** Decides what happens to a turn whose agent is gone. */
  async #pickUp(reason: "crash" | "restart" | "answered", why?: string): Promise<void> {
    const { turn, asks } = this.#session;
    if (turn === undefined || turn.phase === "paused") return;
    if (turn.phase === "stopping") {
      await this.#finish({ outcome: "interrupted" });
      return;
    }
    const crashes = turn.crashes + (reason === "crash" ? 1 : 0);
    const { atRest: _, ...next } = { ...turn, crashes };
    const tooMany = crashes >= MAX_CRASHES;
    // A helper does not come back, so its question cannot be answered any more.
    const over = asks.filter((ask) => tooMany || ask.fromHelper);
    const waiting = asks.filter((ask) => !over.includes(ask));
    const drafts: Draft[] = over.map((ask) => closed(ask, "agent-stopped"));
    if (why !== undefined) {
      // What it said as it died is often the only clue, and is kept for the owner alone.
      const problem = new RequestError("agent-failed");
      drafts.unshift({ type: "error", body: { error: problem.info() }, author: ATELIER });
    }
    const session = why === undefined ? this.#session : { ...this.#session, problem: why };
    if (tooMany) {
      await this.#save(
        [...drafts, { type: "turn.paused", body: { reason: "crashes", crashes }, author: ATELIER }],
        { ...session, asks: [], turn: { ...next, phase: "paused" } },
      );
      return;
    }
    if (waiting.length > 0) {
      await this.#save(drafts, { ...session, asks: waiting, turn: next });
      return;
    }
    await this.#save(
      [...drafts, { type: "turn.resumed", body: { reason, crashes }, author: ATELIER }],
      { ...session, asks: [], turn: next },
    );
    await this.#drive();
  }

  #startIdle(): void {
    const live = this.#live;
    if (live === undefined) return;
    clearTimeout(live.idle);
    live.idle = setTimeout(() => {
      this.#later(async () => {
        if (this.#live !== live || this.#session.turn !== undefined) return;
        // A helper that works on in the background keeps the agent alive.
        if (live.helpers.size > 0) this.#startIdle();
        else await this.#endAgent();
      });
    }, IDLE_MS);
    live.idle.unref();
  }

  async #endAgent(): Promise<void> {
    const live = this.#live;
    if (live === undefined) return;
    this.#live = undefined;
    clearTimeout(live.idle);
    clearTimeout(live.stop);
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, STOP_MS);
    });
    try {
      await Promise.race([live.agent.stop(), late]);
    } catch (error) {
      this.#around.log(`The agent did not stop cleanly: ${message(error)}`);
    }
    clearTimeout(timer);
  }

  /** Ends the agent, and notes that it was on purpose. The turn carries on at the next start. */
  close(): Promise<void> {
    return this.#lane.run(async () => {
      if (this.#closing) return;
      this.#closing = true;
      const { turn } = this.#session;
      try {
        if (turn !== undefined && turn.phase !== "paused") {
          await this.#save([], { ...this.#session, turn: { ...turn, atRest: true } });
        }
      } finally {
        await this.#endAgent();
      }
    });
  }
}

function closed(ask: OpenAsk, reason: EventBody<"request.closed">["reason"]): Draft {
  return { type: "request.closed", body: { requestId: ask.requestId, reason }, author: ATELIER };
}

function decision(answer: PersonAnswer): Decision {
  if (answer.kind === "deny") return answer;
  const input = answer.kind === "allow" ? answer.input : undefined;
  return input === undefined ? { kind: "allow" } : { kind: "allow", input };
}

export async function isFolder(path: string): Promise<boolean> {
  const found = await stat(path).catch(() => undefined);
  return found?.isDirectory() === true;
}
