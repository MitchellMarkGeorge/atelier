import { join } from "node:path";

import Database from "better-sqlite3";

/** Thrown when another runner already has the data folder. */
export class FolderInUse extends Error {
  constructor(folder: string) {
    super(`Another runner is using ${folder}.`);
    this.name = "FolderInUse";
  }
}

export interface FolderLock {
  release(): void;
}

/**
 * Takes a data folder for this runner. The lock is one SQLite holds on a small
 * file of its own, which the operating system lets go of when the process ends,
 * however it ends. A file with a process id in it would stay behind after a
 * crash, and would have to be guessed about.
 */
export function lockFolder(folder: string): FolderLock {
  const database = new Database(join(folder, "runner.lock"), { timeout: 0 });
  try {
    database.exec("BEGIN EXCLUSIVE");
  } catch (error) {
    database.close();
    if (error instanceof Database.SqliteError && error.code.startsWith("SQLITE_BUSY")) {
      throw new FolderInUse(folder);
    }
    throw error;
  }
  return {
    release: () => {
      database.close();
    },
  };
}
