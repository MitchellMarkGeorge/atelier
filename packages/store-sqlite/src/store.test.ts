import { spawn } from "node:child_process";
import { once } from "node:events";
import { chmod, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { storeTests } from "@atelier/store-testing";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DatabaseTooNew, openDatabase, restoreBackup } from "./database.ts";
import { FolderInUse, lockFolder } from "./lock.ts";
import { sqliteStore } from "./store.ts";

const newFolder = () => mkdtemp(join(tmpdir(), "atelier-store-"));

function notes(database: Database.Database): unknown[] {
  return database.prepare("SELECT * FROM notes").all();
}

storeTests("sqliteStore", async () => {
  const folder = await newFolder();
  return {
    open: () => Promise.resolve(sqliteStore(join(folder, "atelier.db"))),
    remove: () => rm(folder, { recursive: true }),
  };
});

describe("in a folder", () => {
  let folder: string;
  let path: string;

  beforeEach(async () => {
    folder = await newFolder();
    path = join(folder, "atelier.db");
  });

  afterEach(() => rm(folder, { recursive: true }));

  const FIRST = "CREATE TABLE notes (text TEXT NOT NULL) STRICT;";
  const SECOND = "ALTER TABLE notes ADD COLUMN done INTEGER NOT NULL DEFAULT 0;";

  /** Opens the database, does one thing and closes it. */
  function using<Result>(
    migrations: readonly string[],
    use: (database: Database.Database) => Result,
  ): Result {
    const database = openDatabase(path, migrations);
    try {
      return use(database);
    } finally {
      database.close();
    }
  }

  describe("openDatabase", () => {
    it("lets only this user read the file, and what is beside it", async () => {
      const store = sqliteStore(path);
      await store.sessions();
      const modes = await Promise.all(
        (await readdir(folder)).map(async (file) => (await stat(join(folder, file))).mode & 0o777),
      );
      await store.close();

      expect(modes.length).toBeGreaterThan(1);
      expect(new Set(modes)).toEqual(new Set([0o600]));
    });

    it("waits for the disk before it says something is saved", () => {
      using([FIRST], (database) => {
        expect(database.pragma("synchronous", { simple: true })).toBe(2);
        expect(database.pragma("journal_mode", { simple: true })).toBe("wal");
      });
    });

    it("keeps what was there when it updates, and can go back", () => {
      using([FIRST], (database) => database.exec("INSERT INTO notes VALUES ('before')"));
      using([FIRST, SECOND], (database) => {
        expect(notes(database)).toEqual([{ text: "before", done: 0 }]);
        database.exec("INSERT INTO notes VALUES ('after', 1)");
      });

      expect(() => using([FIRST], notes)).toThrow(DatabaseTooNew);
      expect(restoreBackup(path)).toBe(true);
      expect(using([FIRST], notes)).toEqual([{ text: "before" }]);
      expect(restoreBackup(path)).toBe(false);

      const replaced = new Database(`${path}.failed-update`);
      expect(notes(replaced)).toHaveLength(2);
      replaced.close();
    });

    it("leaves the database as it was when an update fails half-way", () => {
      using([FIRST], (database) => database.exec("INSERT INTO notes VALUES ('before')"));

      expect(() => using([FIRST, SECOND, "CREATE TABLE notes (x);"], notes)).toThrow(/exists/);
      expect(using([FIRST], notes)).toEqual([{ text: "before" }]);
    });

    it("makes no copy of a database that is new", async () => {
      using([FIRST, SECOND], notes);

      expect(await readdir(folder)).toEqual(["atelier.db"]);
    });
  });

  describe("lockFolder", () => {
    it("lets one runner in at a time", () => {
      const first = lockFolder(folder);

      expect(() => lockFolder(folder)).toThrow(FolderInUse);
      first.release();
      lockFolder(folder).release();
    });

    it("says so when it cannot lock for another reason", async () => {
      await writeFile(join(folder, "runner.lock"), "This is not a database, and is long enough.");
      await chmod(join(folder, "runner.lock"), 0o600);

      expect(() => lockFolder(folder)).toThrow(/not a database/);
    });

    it("is let go when the runner that had it is killed", async () => {
      const lock = new URL("lock.ts", import.meta.url).href;
      const script = `
        const { lockFolder } = await import(${JSON.stringify(lock)});
        globalThis.lock = lockFolder(${JSON.stringify(folder)});
        process.stdout.write("locked");
        setInterval(() => {}, 1000);
      `;
      const other = spawn(process.execPath, ["--input-type=module", "-e", script], {
        stdio: ["ignore", "pipe", "inherit"],
      });
      await once(other.stdout, "data");
      expect(() => lockFolder(folder)).toThrow(FolderInUse);

      const exited = once(other, "exit");
      other.kill("SIGKILL");
      await exited;
      lockFolder(folder).release();
    });
  });
});
