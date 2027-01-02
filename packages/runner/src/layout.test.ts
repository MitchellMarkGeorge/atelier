import { chmod, mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { makeLayout } from "./layout.ts";

const made: string[] = [];

afterEach(async () => {
  for (const folder of made.splice(0)) await rm(folder, { recursive: true });
});

describe("makeLayout", () => {
  it("makes the folders, and closes the data folder to everyone else", async () => {
    const base = await mkdtemp(join(tmpdir(), "atelier-layout-"));
    made.push(base);
    const root = join(base, "atelier");
    await mkdir(join(root, "data"), { recursive: true });
    await chmod(join(root, "data"), 0o755);

    const layout = await makeLayout(root);

    expect((await readdir(root)).toSorted()).toEqual(["data", "sessions"]);
    expect((await stat(layout.data)).mode & 0o777).toBe(0o700);
    expect(await makeLayout(root)).toEqual(layout);
  });
});
