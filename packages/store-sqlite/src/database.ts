import { chmodSync, existsSync, renameSync, rmSync } from "node:fs";

import Database from "better-sqlite3";

import { MIGRATIONS } from "./migrations.ts";

/** Thrown when a newer version of Atelier has changed the database in a way this one cannot read. */
export class DatabaseTooNew extends Error {
  constructor(found: number, known: number) {
    super(`The database is at version ${found} and this Atelier knows up to ${known}.`);
    this.name = "DatabaseTooNew";
  }
}

/** SQLite keeps what it has not yet folded into the database in files beside it. */
const BESIDE = ["-wal", "-shm"];

function backupOf(path: string): string {
  return `${path}.before-update`;
}

function versionOf(database: Database.Database): number {
  return Number(database.pragma("user_version", { simple: true }));
}

/**
 * Opens the database and brings it up to date. When that changes one that was
 * in use, the old one is copied first, and `restoreBackup` puts it back if the
 * new version of Atelier turns out not to work.
 */
export function openDatabase(
  path: string,
  migrations: readonly string[] = MIGRATIONS,
): Database.Database {
  const database = new Database(path, { timeout: 5000 });
  try {
    // Only this user can read it, also when the data folder is opened up by hand.
    chmodSync(path, 0o600);
    const version = versionOf(database);
    // Looked at before anything is changed, so a newer database is left as it was.
    if (version > migrations.length) throw new DatabaseTooNew(version, migrations.length);
    database.pragma("journal_mode = WAL");
    // Waits for the disk on every commit. The runner acts on what it saved, so it must be there
    // after a power cut too.
    database.pragma("synchronous = FULL");
    database.pragma("foreign_keys = ON");
    if (version < migrations.length) migrate(database, path, version, migrations);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

function migrate(
  database: Database.Database,
  path: string,
  from: number,
  migrations: readonly string[],
): void {
  if (from > 0) {
    // Copied beside it first, so a copy that is cut off never looks like a finished one.
    const partial = `${backupOf(path)}.partial`;
    rmSync(partial, { force: true });
    database.prepare("VACUUM INTO ?").run(partial);
    chmodSync(partial, 0o600);
    renameSync(partial, backupOf(path));
  }
  // All of them or none, so a failure leaves the database at the version it was.
  database
    .transaction(() => {
      for (const migration of migrations.slice(from)) database.exec(migration);
      database.pragma(`user_version = ${migrations.length}`);
    })
    .exclusive();
}

/**
 * Puts back the copy made before the last update. The database it replaces is
 * kept as `.failed-update`, because it may hold work the copy does not have.
 * Gives false when there is no copy. The database must be closed.
 */
export function restoreBackup(path: string): boolean {
  const backup = backupOf(path);
  if (!existsSync(backup)) return false;
  for (const end of ["", ...BESIDE]) {
    rmSync(`${path}.failed-update${end}`, { force: true });
    if (existsSync(path + end)) renameSync(path + end, `${path}.failed-update${end}`);
  }
  renameSync(backup, path);
  return true;
}
