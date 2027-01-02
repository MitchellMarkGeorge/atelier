import { bodySize, newId } from "@atelier/protocol";
import type { EventRecord, QueuedPrompt } from "@atelier/protocol";
import { StoreConflict } from "@atelier/runner";
import type { Change, SavedSession, Store } from "@atelier/runner";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/** A place a store can be opened in, closed and opened again. */
export interface StorePlace {
  open(): Promise<Store>;
  /** Removes it. */
  remove(): Promise<void>;
}

function newSession(createdAt = 1000): SavedSession {
  return {
    id: newId("session", createdAt),
    title: "Notes",
    state: "active",
    agent: "fake",
    folder: "/tmp/notes",
    permissions: "ask",
    createdAt,
    updatedAt: createdAt,
    lastSeq: 0,
    asks: [],
  };
}

function newPrompt(session: SavedSession, text: string): QueuedPrompt {
  return { id: newId("prompt"), sessionId: session.id, text, queuedAt: 1000 };
}

/** A change that adds one event for each of `titles`. */
function rename(session: SavedSession, ...titles: string[]): Change {
  const events = titles.map((title, index): EventRecord => {
    const body = { title };
    return {
      id: newId("event"),
      sessionId: session.id,
      seq: session.lastSeq + index + 1,
      time: 1000 + index,
      author: { kind: "person", id: newId("person") },
      type: "session.renamed",
      sizes: { body: bodySize(body) },
      body,
    };
  });
  return {
    session: {
      ...session,
      title: titles.at(-1) ?? session.title,
      lastSeq: session.lastSeq + titles.length,
    },
    after: session.lastSeq,
    events,
  };
}

/** Every store must pass these. `make` gives a new, empty place each time. */
export function storeTests(name: string, make: () => Promise<StorePlace>): void {
  describe(`${name} as a store`, () => {
    let place: StorePlace;
    let store: Store;

    beforeEach(async () => {
      place = await make();
      store = await place.open();
    });

    afterEach(async () => {
      await store.close();
      await place.remove();
    });

    const restart = async (): Promise<void> => {
      await store.close();
      store = await place.open();
    };

    it("starts with nothing", async () => {
      const { id } = newSession();

      expect(await store.session(id)).toBeUndefined();
      expect(await store.sessions()).toEqual([]);
      expect(await store.events(id, 0, 10)).toEqual([]);
      expect(await store.queue(id)).toEqual([]);
      expect(await store.receipt(newId("request"))).toBeUndefined();
    });

    it("keeps everything in a change, also after a restart", async () => {
      const { session, ...change } = rename(newSession(), "One", "Two 漢字 👋");
      const full: SavedSession = {
        ...session,
        agentSessionId: "agent-1",
        asks: [
          { type: "question.asked", requestId: "ask-1", about: "Which one?", fromHelper: false },
        ],
        turn: {
          id: newId("turn"),
          promptId: newId("prompt"),
          text: "Go.",
          phase: "running",
          crashes: 2,
          reached: true,
          given: [{ about: "x", answer: { kind: "deny", reason: "No." } }],
        },
      };
      const prompt = newPrompt(session, "Next");
      const receipt = {
        requestId: newId("request"),
        fingerprint: "f",
        reply: { ok: [1] },
        time: 5,
      };
      await store.commit({ ...change, session: full, queued: [prompt], receipt });
      await restart();

      expect(await store.session(session.id)).toEqual(full);
      expect(await store.events(session.id, 0, 10)).toEqual(change.events);
      expect(await store.queue(session.id)).toEqual([prompt]);
      expect(await store.receipt(receipt.requestId)).toEqual(receipt);
    });

    it("drops what a session no longer has", async () => {
      const first = rename({ ...newSession(), agentSessionId: "agent-1" }, "One");
      await store.commit(first);
      const { agentSessionId: _, ...without } = first.session;
      await store.commit({ session: without, after: 1, events: [] });

      expect(await store.session(without.id)).toEqual(without);
    });

    it("gives events after a number, in order and no more than asked for", async () => {
      const first = rename(newSession(), "1", "2", "3");
      await store.commit(first);
      await store.commit(rename(first.session, "4", "5"));
      const seqs = async (after: number, limit: number) =>
        (await store.events(first.session.id, after, limit)).map((event) => event.seq);

      expect(await seqs(0, 10)).toEqual([1, 2, 3, 4, 5]);
      expect(await seqs(2, 2)).toEqual([3, 4]);
      expect(await seqs(5, 10)).toEqual([]);
      expect(await seqs(9, 10)).toEqual([]);
    });

    it("lists sessions newest first and keeps them apart", async () => {
      const older = rename(newSession(1000), "Older");
      const newer = rename(newSession(2000), "Newer", "Newest");
      await store.commit(newer);
      await store.commit(older);

      expect((await store.sessions()).map((session) => session.title)).toEqual(["Newest", "Older"]);
      expect(await store.events(older.session.id, 0, 10)).toEqual(older.events);
    });

    it("keeps prompts in order through changes", async () => {
      const { session } = rename(newSession());
      const [one, two, three] = [
        newPrompt(session, "one"),
        newPrompt(session, "two"),
        newPrompt(session, "three"),
      ];
      await store.commit({ session, after: 0, events: [], queued: [one, two] });
      await store.commit({ session, after: 0, events: [], queued: [three], unqueued: [one.id] });
      await store.commit({ session, after: 0, events: [], changed: [{ id: two.id, text: "2" }] });
      await restart();

      expect(await store.queue(session.id)).toEqual([{ ...two, text: "2" }, three]);
    });

    it("refuses a change worked out from an older session, and saves none of it", async () => {
      const first = rename(newSession(), "One");
      await store.commit(first);
      await store.commit(rename(first.session, "Two"));
      const requestId = newId("request");
      const late: Change = {
        ...rename(first.session, "Late"),
        queued: [newPrompt(first.session, "late")],
        receipt: { requestId, fingerprint: "f", reply: {}, time: 1 },
      };

      await expect(store.commit(late)).rejects.toThrow(StoreConflict);
      await expect(store.commit(first)).rejects.toThrow(StoreConflict);
      expect((await store.session(first.session.id))?.title).toBe("Two");
      expect(await store.events(first.session.id, 0, 10)).toHaveLength(2);
      expect(await store.queue(first.session.id)).toEqual([]);
      expect(await store.receipt(requestId)).toBeUndefined();
    });

    it("refuses a request that was already done, and saves none of it", async () => {
      const receipt = { requestId: newId("request"), fingerprint: "f", reply: {}, time: 1 };
      const first = rename(newSession(), "One");
      await store.commit({ ...first, receipt });

      await expect(store.commit({ ...rename(first.session, "Two"), receipt })).rejects.toThrow(
        StoreConflict,
      );
      expect(await store.session(first.session.id)).toEqual(first.session);
      expect(await store.events(first.session.id, 0, 10)).toEqual(first.events);
    });

    it("refuses events that leave a gap", async () => {
      const first = rename(newSession(), "One", "Two");

      await expect(store.commit({ ...first, events: first.events.slice(1) })).rejects.toThrow();
      await expect(store.commit({ ...first, events: first.events.slice(0, 1) })).rejects.toThrow();
      expect(await store.sessions()).toEqual([]);
    });

    it("does not let go of what it holds", async () => {
      const first = rename(newSession(), "One");
      await store.commit(first);
      const [event] = await store.events(first.session.id, 0, 1);
      Object.assign(event ?? {}, { type: "changed" });

      expect(await store.events(first.session.id, 0, 1)).toEqual(first.events);
    });

    it("keeps the first person", async () => {
      const person = newId("person");

      expect(await store.person(person)).toBe(person);
      await restart();
      expect(await store.person(newId("person"))).toBe(person);
    });
  });
}
