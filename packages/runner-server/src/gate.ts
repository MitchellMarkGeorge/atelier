import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";

/** A ticket is used at once, by the window that asked for it. */
export const TICKET_MS = 10_000;
/** More than this many unused tickets means something is wrong, so the oldest go. */
const MAX_TICKETS = 64;

export type Refusal = "host" | "origin" | "secret" | "ticket";

function digest(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

/** Something long enough that nobody can guess it. */
function unguessable(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Decides who may talk to the runner. Any program on the computer can reach
 * the port, and any web page can make a browser try, so each request is asked
 * three things:
 *
 * - **Host:** is it meant for this address? A web page whose name was pointed
 *   at this computer sends its own name.
 * - **Origin:** is it from the app's window? A browser always says which page a
 *   socket or a changing request comes from, and a page cannot alter that.
 * - **The secret,** which only the program that started the runner was given.
 */
export class Gate {
  readonly secret = unguessable();
  readonly #secretDigest = digest(this.secret);
  readonly #origins: ReadonlySet<string>;
  readonly #now: () => number;
  readonly #tickets = new Map<string, number>();
  #host = "";

  constructor(origins: readonly string[], now: () => number) {
    this.#origins = new Set(origins);
    this.#now = now;
  }

  /** Known only once the system has picked a port. */
  set port(port: number) {
    this.#host = `127.0.0.1:${port}`;
  }

  /** Checks where a request is for and where it is from. */
  checkAddress(headers: IncomingHttpHeaders): Refusal | undefined {
    if (headers.host !== this.#host) return "host";
    const { origin } = headers;
    // A program that is not a browser sends none. It still needs the secret.
    if (origin !== undefined && !this.#origins.has(origin)) return "origin";
    return undefined;
  }

  checkSecret(headers: IncomingHttpHeaders): Refusal | undefined {
    const [scheme, given, ...rest] = (headers.authorization ?? "").split(" ");
    if (scheme !== "Bearer" || given === undefined || rest.length > 0) return "secret";
    // Compared in the same time however much of it is right.
    return timingSafeEqual(digest(given), this.#secretDigest) ? undefined : "secret";
  }

  newTicket(): { ticket: string; expiresAt: number } {
    const now = this.#now();
    for (const [ticket, until] of this.#tickets) {
      if (until <= now || this.#tickets.size >= MAX_TICKETS) this.#tickets.delete(ticket);
    }
    const ticket = unguessable();
    const expiresAt = now + TICKET_MS;
    // Kept as a digest, so looking one up does not tell how much of a guess is right.
    this.#tickets.set(digest(ticket).toString("hex"), expiresAt);
    return { ticket, expiresAt };
  }

  /** Takes a ticket. It works once, and not after it has expired. */
  takeTicket(ticket: string | null): Refusal | undefined {
    if (ticket === null) return "ticket";
    const key = digest(ticket).toString("hex");
    const until = this.#tickets.get(key);
    this.#tickets.delete(key);
    return until !== undefined && this.#now() < until ? undefined : "ticket";
  }
}
