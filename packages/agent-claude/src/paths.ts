import { realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

import { z } from "zod";

/** The tools that only read. Any other tool that is given a path is taken to change it. */
const READING = new Set(["Read", "Glob", "Grep", "LS", "NotebookRead"]);

const PathInput = z.looseObject({
  file_path: z.string().optional(),
  notebook_path: z.string().optional(),
  path: z.string().optional(),
});

/**
 * Where a path really leads: links followed, `..` and `~` worked out. The file
 * itself may not exist yet, so the nearest folder that does is followed.
 */
async function real(path: string, folder: string): Promise<string> {
  const home = path === "~" || path.startsWith("~/") ? join(homedir(), path.slice(1)) : path;
  const full = resolve(folder, home);
  try {
    return await realpath(full);
  } catch {
    const parent = dirname(full);
    return parent === full ? full : join(await real(parent, folder), basename(full));
  }
}

/** A Mac's disk takes `Settings.json` and `settings.json` as the same file. */
function comparable(path: string, platform: NodeJS.Platform): string {
  return platform === "darwin" || platform === "win32" ? path.normalize("NFC").toLowerCase() : path;
}

/** Whether `path` is `place` or inside it. */
export async function isInside(
  path: string,
  place: string,
  folder: string,
  platform: NodeJS.Platform = process.platform,
): Promise<boolean> {
  const [from, to] = await Promise.all([real(place, folder), real(path, folder)]);
  const way = relative(comparable(from, platform), comparable(to, platform));
  return way === "" || (way !== ".." && !way.startsWith("../") && !isAbsolute(way));
}

/** Whether a tool call would change one of these files, or something in one of these folders. */
export async function changesOneOf(
  places: readonly string[],
  tool: string,
  input: unknown,
  folder: string,
): Promise<boolean> {
  if (places.length === 0 || READING.has(tool)) return false;
  const given = PathInput.safeParse(input).data;
  const paths = [given?.file_path, given?.notebook_path, given?.path].filter(
    (path) => path !== undefined,
  );
  for (const path of paths) {
    for (const place of places) if (await isInside(path, place, folder)) return true;
  }
  return false;
}
