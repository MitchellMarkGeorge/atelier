/**
 * Each entry takes the database from one version to the next, and its place in
 * the list is its version. Only add to the end: a database that has one of
 * these never runs it again, so a change to it would reach nobody.
 */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    last_seq INTEGER NOT NULL,
    -- The whole session as JSON. The columns above are what is searched and compared.
    session TEXT NOT NULL
  ) STRICT;

  CREATE TABLE events (
    session_id TEXT NOT NULL REFERENCES sessions (id),
    seq INTEGER NOT NULL,
    id TEXT NOT NULL UNIQUE,
    -- Everything but the body, as JSON.
    header TEXT NOT NULL,
    -- Apart from the header, because it will be locked when a session is shared.
    body TEXT NOT NULL,
    PRIMARY KEY (session_id, seq)
  ) STRICT;

  CREATE TABLE prompts (
    -- The order they joined the queue in.
    place INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    session_id TEXT NOT NULL REFERENCES sessions (id),
    text TEXT NOT NULL,
    queued_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX prompts_by_session ON prompts (session_id, place);

  CREATE TABLE receipts (
    request_id TEXT PRIMARY KEY,
    fingerprint TEXT NOT NULL,
    reply TEXT NOT NULL,
    time INTEGER NOT NULL
  ) STRICT;

  -- The one person this computer belongs to.
  CREATE TABLE person (
    only_one INTEGER PRIMARY KEY CHECK (only_one = 1),
    id TEXT NOT NULL
  ) STRICT;
  `,
];
