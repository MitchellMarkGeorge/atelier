import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { sqliteStore } from "@atelier/store-sqlite";
import { memory, memoryStore } from "@atelier/store-testing";

import { runnerTests } from "./suite.ts";

runnerTests("a store in memory", () => {
  const held = memory();
  return Promise.resolve({
    open: () => Promise.resolve(memoryStore(held)),
    remove: () => Promise.resolve(),
  });
});

runnerTests("SQLite", async () => {
  const folder = await mkdtemp(join(tmpdir(), "atelier-runner-store-"));
  return {
    open: () => Promise.resolve(sqliteStore(join(folder, "atelier.db"))),
    remove: () => rm(folder, { recursive: true }),
  };
});
