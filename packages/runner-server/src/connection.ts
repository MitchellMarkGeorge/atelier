import {
  Envelope,
  PROTOCOL_VERSION,
  RequestError,
  agreeVersion,
  envelope,
  newId,
  readClientMessage,
} from "@atelier/protocol";
import type { ClientMessage, RunnerMessage, Session, SessionId } from "@atelier/protocol";
import type { Notice, Requests } from "@atelier/runner";
import type { WebSocket } from "ws";
import { ZodError } from "zod";

/** The versions this runner can speak. */
const OURS = { oldest: 1, newest: PROTOCOL_VERSION };
/** How long a client has to say hello. */
const HELLO_MS = 10_000;
/** With this much waiting to be read, a client is slow and is sent no more until it has caught up. */
const SLOW_BYTES = 4 * 1024 * 1024;
/** How many saved events are read and sent at a time. */
const PAGE = 200;

/** Codes a socket is closed with, from the range that is free for programs. */
export const CLOSE = { version: 4001, hello: 4002, stopping: 4003 } as const;

/** One session a client follows. */
interface Follow {
  /** The last event that was sent. */
  seq: number;
  /** The newest event there is, as far as is known. */
  newest: number;
  /** Caught up: what happens next is sent as it happens. */
  current: boolean;
}

/**
 * One client on a socket. What it is sent of a session has no gaps and no
 * repeats, because there is a single rule: saved events are read from the
 * store until there are no more, and only then is the next one passed on as
 * it happens. One that arrives while the store is being read just moves the
 * end. A client that reads too slowly goes back to being read to.
 */
export class Connection {
  readonly #socket: WebSocket;
  readonly #requests: Requests;
  readonly #log: (line: string) => void;
  readonly #follows = new Map<SessionId, Follow>();
  /** Steps someone has open, whose output is wanted. */
  readonly #steps = new Set<string>();
  /** Rows a slow client has yet to be sent. Only the newest of each matters. */
  readonly #rows = new Map<SessionId, Session>();
  readonly #hello: NodeJS.Timeout;
  #sendingRows = false;
  #ready = false;

  constructor(socket: WebSocket, requests: Requests, log: (line: string) => void) {
    this.#socket = socket;
    this.#requests = requests;
    this.#log = log;
    this.#hello = setTimeout(() => {
      socket.close(CLOSE.hello, "No hello");
    }, HELLO_MS);
    socket.on("message", (data) => {
      // ws gives a list of pieces only when asked to, so this is one buffer.
      const text = Buffer.isBuffer(data) ? data.toString("utf8") : "";
      this.#receive(text);
    });
    socket.on("close", () => {
      clearTimeout(this.#hello);
      this.#follows.clear();
      this.#steps.clear();
    });
  }

  /** Sends a message. Done once it has left for the client, or once there is no client. */
  #send(message: RunnerMessage): Promise<void> {
    return new Promise((resolve) => {
      if (this.#socket.readyState !== this.#socket.OPEN) {
        resolve();
        return;
      }
      const text = JSON.stringify(envelope(newId("message"), message.type, message.body));
      this.#socket.send(text, () => {
        resolve();
      });
    });
  }

  /** Sends a message nobody waits for. */
  #tell(message: RunnerMessage): void {
    void this.#send(message);
  }

  #fail(error: unknown, replyTo: string | undefined): void {
    let problem = new RequestError("internal");
    if (error instanceof RequestError) problem = error;
    else if (error instanceof ZodError || error instanceof SyntaxError) {
      problem = new RequestError("bad-request");
    } else this.#log(`A socket message failed: ${String(error)}`);
    this.#tell({
      type: "error",
      body: { error: problem.info(), ...(replyTo === undefined ? {} : { replyTo }) },
    });
  }

  #receive(text: string): void {
    let id: string | undefined;
    try {
      const outer = Envelope.parse(JSON.parse(text));
      ({ id } = outer);
      const message = readClientMessage(outer);
      // A newer client may say more than this runner knows. It learns that from the error.
      if (message === undefined) throw new RequestError("bad-request", `Unknown: ${outer.type}.`);
      this.#handle(message, id);
    } catch (error) {
      this.#fail(error, id);
    }
  }

  #handle(message: ClientMessage, id: string): void {
    if (message.type === "hello") {
      const version = agreeVersion(message.body, OURS);
      if (version === undefined) {
        this.#fail(new RequestError("version-not-supported"), id);
        this.#socket.close(CLOSE.version, "No version in common");
        return;
      }
      clearTimeout(this.#hello);
      this.#ready = true;
      this.#tell({ type: "welcome", body: { version } });
      return;
    }
    if (!this.#ready) throw new RequestError("bad-request", "Say hello first.");
    const { sessionId } = message.body;
    switch (message.type) {
      case "session.follow":
        this.#follow(sessionId, message.body.after).catch((error: unknown) => {
          this.#follows.delete(sessionId);
          this.#fail(error, id);
        });
        break;
      case "session.leave":
        this.#follows.delete(sessionId);
        break;
      case "step.open":
        this.#steps.add(stepKey(sessionId, message.body.toolCallId));
        break;
      case "step.close":
        this.#steps.delete(stepKey(sessionId, message.body.toolCallId));
        break;
    }
  }

  async #follow(
    sessionId: SessionId,
    after: Extract<ClientMessage, { type: "session.follow" }>["body"]["after"],
  ): Promise<void> {
    const follow: Follow = { seq: after?.seq ?? 0, newest: 0, current: false };
    // In place before the store is read, so nothing that happens meanwhile is missed.
    this.#follows.set(sessionId, follow);
    if (after !== undefined) {
      const { events } = await this.#requests["session.events"]({
        sessionId,
        after: after.seq - 1,
        limit: 1,
      });
      if (events[0]?.id !== after.id) {
        follow.seq = 0;
        if (this.#follows.get(sessionId) === follow) {
          this.#tell({ type: "session.reset", body: { sessionId } });
        }
      }
    }
    await this.#catchUp(sessionId, follow);
  }

  async #catchUp(sessionId: SessionId, follow: Follow): Promise<void> {
    while (this.#follows.get(sessionId) === follow) {
      const { events, more } = await this.#requests["session.events"]({
        sessionId,
        after: follow.seq,
        limit: PAGE,
      });
      // It may have left, or asked again, while the store was read.
      if (this.#follows.get(sessionId) !== follow) return;
      const last = events.at(-1);
      if (last !== undefined) {
        follow.seq = last.seq;
        // Waited for, so a slow client is never owed more than a page.
        await this.#send({ type: "session.events", body: { sessionId, events } });
      }
      if (!more && follow.newest <= follow.seq) {
        follow.current = true;
        this.#tell({ type: "session.current", body: { sessionId, lastSeq: follow.seq } });
        return;
      }
    }
  }

  get #slow(): boolean {
    return this.#socket.bufferedAmount > SLOW_BYTES;
  }

  /** Passes on what happened. `row` is set when the session's row in a list changed. */
  notice(notice: Notice, row: boolean): void {
    if (!this.#ready) return;
    if (notice.kind === "limits") {
      const { agent, limits } = notice;
      // A slow client can do without: the next turn says it again.
      if (!this.#slow) this.#tell({ type: "agent.limits", body: { agent, limits: [...limits] } });
      return;
    }
    if (notice.kind === "live") {
      const { sessionId, turnId, event } = notice;
      const wanted =
        event.type === "tool.output"
          ? this.#steps.has(stepKey(sessionId, event.toolCallId))
          : this.#follows.has(sessionId);
      if (wanted && !this.#slow) {
        this.#tell({ type: "session.live", body: { sessionId, turnId, event } });
      }
      return;
    }
    const { session, events } = notice;
    this.#passOn(session.id, events);
    if (!row) return;
    if (!this.#slow && !this.#sendingRows) {
      this.#tell({ type: "session.changed", body: { session } });
      return;
    }
    this.#rows.set(session.id, session);
    void this.#sendRows();
  }

  #passOn(sessionId: SessionId, events: Extract<Notice, { kind: "saved" }>["events"]): void {
    const follow = this.#follows.get(sessionId);
    const last = events.at(-1);
    if (follow === undefined || last === undefined) return;
    follow.newest = Math.max(follow.newest, last.seq);
    if (!follow.current) return;
    const next = events.filter((event) => event.seq > follow.seq);
    if (next[0] === undefined) return;
    if (next[0].seq === follow.seq + 1 && !this.#slow) {
      follow.seq = last.seq;
      this.#tell({ type: "session.events", body: { sessionId, events: next } });
      return;
    }
    follow.current = false;
    this.#catchUp(sessionId, follow).catch((error: unknown) => {
      this.#follows.delete(sessionId);
      this.#fail(error, undefined);
    });
  }

  async #sendRows(): Promise<void> {
    if (this.#sendingRows) return;
    this.#sendingRows = true;
    for (let [next] = this.#rows; next !== undefined; [next] = this.#rows) {
      const [sessionId, session] = next;
      this.#rows.delete(sessionId);
      await this.#send({ type: "session.changed", body: { session } });
    }
    this.#sendingRows = false;
  }
}

function stepKey(sessionId: SessionId, toolCallId: string): string {
  return `${sessionId} ${toolCallId}`;
}
