import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { changesOneOf, isInside } from "./paths.ts";

let home = "";
let own = "";
let places: string[] = [];

beforeAll(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), "atelier-paths-")));
  own = join(home, "sessions", "own");
  await mkdir(own, { recursive: true });
  await mkdir(join(home, "data"));
  await writeFile(join(home, "settings.json"), "{}");
  await symlink(join(home, "data"), join(own, "link"));
  await symlink(join(home, "settings.json"), join(own, "notes.json"));
  places = [join(home, "settings.json"), join(home, "data")];
});

afterAll(() => rm(home, { recursive: true }));

const writes = (path: string) => changesOneOf(places, "Write", { file_path: path }, own);

describe("changesOneOf", () => {
  it("finds the file, and anything in the folder, that exists or not", async () => {
    expect(await writes(join(home, "settings.json"))).toBe(true);
    expect(await writes(join(home, "data", "new", "deep.txt"))).toBe(true);
  });

  it("finds them however the path is written", async () => {
    expect(await writes("../../settings.json")).toBe(true);
    expect(await writes(join(own, "..", "..", "data", "x"))).toBe(true);
    expect(await writes(join(own, "link", "x"))).toBe(true);
    expect(await writes(join(own, "notes.json"))).toBe(true);
  });

  it("leaves everything else alone, also names that only start the same", async () => {
    expect(await writes(join(own, "settings.json"))).toBe(false);
    expect(await writes(join(home, "sessions", "other", "a.txt"))).toBe(false);
    expect(await writes(join(home, "data-old", "a.txt"))).toBe(false);
    expect(await writes(join(home, "settings.json.bak"))).toBe(false);
  });

  it("does not ask for reading, and does for a tool it does not know", async () => {
    const input = { file_path: join(home, "settings.json") };
    expect(await changesOneOf(places, "Read", input, own)).toBe(false);
    expect(await changesOneOf(places, "SomeNewTool", input, own)).toBe(true);
    const notebook = { notebook_path: join(home, "data", "a.ipynb") };
    expect(await changesOneOf(places, "NotebookEdit", notebook, own)).toBe(true);
  });
});

describe("isInside", () => {
  it("follows the home folder", async () => {
    expect(await isInside("~/some-file", homedir(), own)).toBe(true);
  });

  it("takes no notice of upper and lower case on a Mac, and does on Linux", async () => {
    const shouted = join(home, "missing", "SETTINGS.json");
    const place = join(home, "missing", "settings.json");
    expect(await isInside(shouted, place, own, "darwin")).toBe(true);
    expect(await isInside(shouted, place, own, "linux")).toBe(false);
  });
});
