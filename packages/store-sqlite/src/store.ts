import { EventRecord, PersonId, QueuedPrompt, RequestId } from "@atelier/protocol";
import { SavedSession, StoreConflict } from "@atelier/runner";
import type { Change, Store } from "@atelier/runner";
import type Database from "better-sqlite3";
import { z } from "zod";

import { openDatabase } from "./database.ts";

/** A database file is another program's as much as this one's, so its rows are checked. */
const SessionRow = z.object({ session: z.string() });
const EventRow = z.object({ header: z.string(), body: z.string() });
const PromptRow = QueuedPrompt;
const ReceiptRow = z.object({
  requestId: RequestId,
  fingerprint: z.string(),
  reply: z.string(),
  time: z.number(),
});
const PersonRow = z.object({ id: PersonId });
const LastSeqRow = z.object({ lastSeq: z.number() });

function readSession(row: unknown): SavedSession {
  return SavedSession.parse(JSON.parse(SessionRow.parse(row).session));
}

function readEvent(row: unknown): EventRecord {
  const { header, body } = EventRow.parse(row);
  return EventRecord.parse({
    ...z.looseObject({}).parse(JSON.parse(header)),
    body: JSON.parse(body),
  });
}

/** SQLite answers at once. Wrapped so that a failure is a rejected promise, as the interface says. */
async function answer<Value>(value: () => Value): Promise<Value> {
  await Promise.resolve();
  return value();
}

/** Keeps sessions in one SQLite file. */
export function sqliteStore(path: string): Store {
  const database = openDatabase(path);
  const sql = statements(database);

  const save = database.transaction((change: Change): void => {
    const { session, after, events, receipt } = change;
    const found = sql.lastSeq.get(session.id);
    if ((found === undefined ? 0 : LastSeqRow.parse(found).lastSeq) !== after) {
      throw new StoreConflict(`The session is not at event ${after}.`);
    }
    if (receipt !== undefined && sql.receipt.get(receipt.requestId) !== undefined) {
      throw new StoreConflict("The request was already done.");
    }
    sql.putSession.run(session.id, session.createdAt, session.lastSeq, JSON.stringify(session));
    for (const [index, { body, ...header }] of events.entries()) {
      if (header.seq !== after + index + 1 || header.sessionId !== session.id) {
        throw new Error("The events do not follow on.");
      }
      sql.addEvent.run(
        session.id,
        header.seq,
        header.id,
        JSON.stringify(header),
        JSON.stringify(body),
      );
    }
    if (session.lastSeq !== after + events.length) throw new Error("The last event is not last.");
    for (const prompt of change.queued ?? []) {
      sql.addPrompt.run(prompt.id, prompt.sessionId, prompt.text, prompt.queuedAt);
    }
    for (const prompt of change.changed ?? []) {
      sql.changePrompt.run(prompt.text, prompt.id, session.id);
    }
    for (const id of change.unqueued ?? []) sql.removePrompt.run(id, session.id);
    if (receipt !== undefined) {
      sql.addReceipt.run(
        receipt.requestId,
        receipt.fingerprint,
        JSON.stringify(receipt.reply),
        receipt.time,
      );
    }
  });

  return {
    commit: (change) =>
      answer(() => {
        save.immediate(change);
      }),
    session: (id) =>
      answer(() => {
        const row = sql.session.get(id);
        return row === undefined ? undefined : readSession(row);
      }),
    sessions: () => answer(() => sql.sessions.all().map(readSession)),
    events: (id, after, limit) => answer(() => sql.events.all(id, after, limit).map(readEvent)),
    queue: (id) => answer(() => sql.queue.all(id).map((row) => PromptRow.parse(row))),
    receipt: (id) =>
      answer(() => {
        const row = sql.receipt.get(id);
        if (row === undefined) return undefined;
        const receipt = ReceiptRow.parse(row);
        const reply: unknown = JSON.parse(receipt.reply);
        return { ...receipt, reply };
      }),
    person: (first) =>
      answer(() => {
        sql.addPerson.run(first);
        return PersonRow.parse(sql.person.get()).id;
      }),
    close: () =>
      answer(() => {
        database.close();
      }),
  };
}

function statements(database: Database.Database) {
  return {
    lastSeq: database.prepare("SELECT last_seq AS lastSeq FROM sessions WHERE id = ?"),
    session: database.prepare("SELECT session FROM sessions WHERE id = ?"),
    sessions: database.prepare("SELECT session FROM sessions ORDER BY created_at DESC, id DESC"),
    putSession: database.prepare(
      `INSERT INTO sessions (id, created_at, last_seq, session) VALUES (?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET last_seq = excluded.last_seq, session = excluded.session`,
    ),
    events: database.prepare(
      "SELECT header, body FROM events WHERE session_id = ? AND seq > ? ORDER BY seq LIMIT ?",
    ),
    addEvent: database.prepare(
      "INSERT INTO events (session_id, seq, id, header, body) VALUES (?, ?, ?, ?, ?)",
    ),
    queue: database.prepare(
      `SELECT id, session_id AS sessionId, text, queued_at AS queuedAt
       FROM prompts WHERE session_id = ? ORDER BY place`,
    ),
    addPrompt: database.prepare(
      "INSERT INTO prompts (id, session_id, text, queued_at) VALUES (?, ?, ?, ?)",
    ),
    changePrompt: database.prepare("UPDATE prompts SET text = ? WHERE id = ? AND session_id = ?"),
    removePrompt: database.prepare("DELETE FROM prompts WHERE id = ? AND session_id = ?"),
    receipt: database.prepare(
      "SELECT request_id AS requestId, fingerprint, reply, time FROM receipts WHERE request_id = ?",
    ),
    addReceipt: database.prepare(
      "INSERT INTO receipts (request_id, fingerprint, reply, time) VALUES (?, ?, ?, ?)",
    ),
    person: database.prepare("SELECT id FROM person"),
    addPerson: database.prepare("INSERT OR IGNORE INTO person (only_one, id) VALUES (1, ?)"),
  };
}
