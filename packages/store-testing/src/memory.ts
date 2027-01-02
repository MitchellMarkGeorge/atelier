import type { EventRecord, PersonId, QueuedPrompt, RequestId, SessionId } from "@atelier/protocol";
import { StoreConflict } from "@atelier/runner";
import type { Change, Receipt, SavedSession, Store } from "@atelier/runner";

/** What a memory store holds. Give it to a second store to see what a restart sees. */
export interface Memory {
  readonly sessions: Map<SessionId, SavedSession>;
  readonly events: Map<SessionId, EventRecord[]>;
  readonly queues: Map<SessionId, QueuedPrompt[]>;
  readonly receipts: Map<RequestId, Receipt>;
  person?: PersonId;
}

export function memory(): Memory {
  return { sessions: new Map(), events: new Map(), queues: new Map(), receipts: new Map() };
}

/** A store for tests that forgets everything when the process ends. */
export function memoryStore(held: Memory = memory()): Store {
  let closed = false;

  // Each answer is a copy, as it would be from a file. It also waits, as a file would.
  const answer = async <Value>(value: () => Value): Promise<Value> => {
    await Promise.resolve();
    if (closed) throw new Error("The store is closed.");
    return structuredClone(value());
  };

  const save = (change: Change): void => {
    const { session, after, events, receipt } = change;
    if ((held.sessions.get(session.id)?.lastSeq ?? 0) !== after) {
      throw new StoreConflict(`The session is not at event ${after}.`);
    }
    if (receipt !== undefined && held.receipts.has(receipt.requestId)) {
      throw new StoreConflict("The request was already done.");
    }
    for (const [index, event] of events.entries()) {
      if (event.seq !== after + index + 1 || event.sessionId !== session.id) {
        throw new Error("The events do not follow on.");
      }
    }
    if (session.lastSeq !== after + events.length) throw new Error("The last event is not last.");

    const texts = new Map(change.changed?.map((prompt) => [prompt.id, prompt.text]));
    const queue = [...(held.queues.get(session.id) ?? []), ...(change.queued ?? [])]
      .filter((prompt) => change.unqueued?.includes(prompt.id) !== true)
      .map((prompt) => ({ ...prompt, text: texts.get(prompt.id) ?? prompt.text }));
    held.queues.set(session.id, queue);
    held.sessions.set(session.id, session);
    held.events.set(session.id, [...(held.events.get(session.id) ?? []), ...events]);
    if (receipt !== undefined) held.receipts.set(receipt.requestId, receipt);
  };

  return {
    commit: (change) => {
      const copy = structuredClone(change);
      return answer(() => {
        save(copy);
      });
    },
    session: (id) => answer(() => held.sessions.get(id)),
    sessions: () =>
      answer(() =>
        [...held.sessions.values()].toSorted(
          (a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1),
        ),
      ),
    events: (id, after, limit) =>
      answer(() => (held.events.get(id) ?? []).slice(after, after + limit)),
    queue: (id) => answer(() => held.queues.get(id) ?? []),
    receipt: (id) => answer(() => held.receipts.get(id)),
    person: (first) => answer(() => (held.person ??= first)),
    close: async () => {
      await Promise.resolve();
      closed = true;
    },
  };
}
