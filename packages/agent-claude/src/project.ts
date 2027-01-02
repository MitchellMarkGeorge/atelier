import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

import type { ProjectRun } from "@atelier/agent-core";
import { z } from "zod";

const Servers = z.looseObject({ mcpServers: z.record(z.string(), z.unknown()).default({}) });
const Server = z.looseObject({
  command: z.string().optional(),
  args: z.array(z.string()).default([]),
  url: z.string().optional(),
});
const Settings = z.record(z.string(), z.unknown());
const Hooks = z.record(
  z.string(),
  z.array(z.looseObject({ matcher: z.string().optional(), hooks: z.array(z.unknown()) })),
);
/** The shape shared by command hooks and settings that name a program, such as the status line. */
const Command = z.looseObject({ type: z.string().optional(), command: z.string() });

/** Shows a value as the project has it. A command is shown as it is run, with anything else after it. */
function show(value: unknown): string {
  if (typeof value === "string") return value;
  const named = Command.safeParse(value).data;
  if (named === undefined) return JSON.stringify(value);
  const { type: _type, command, ...rest } = named;
  return Object.keys(rest).length === 0 ? command : `${command} ${JSON.stringify(rest)}`;
}

/** The content of a file, or nothing when there is none. */
async function read(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    const code = z.looseObject({ code: z.string() }).safeParse(error).data?.code;
    if (code === "ENOENT" || code === "ENOTDIR") return undefined;
    throw error;
  }
}

/**
 * Something in a file that is not in the shape expected. It is shown whole and
 * never passed over: Claude Code might understand what this did not.
 */
function unreadable(file: string, content: string): ProjectRun {
  return { kind: "setting", name: "not understood", runs: content, file };
}

function parse<T>(schema: z.ZodType<T>, content: string): T | undefined {
  try {
    return schema.safeParse(JSON.parse(content)).data;
  } catch {
    return undefined;
  }
}

function servers(file: string, content: string): ProjectRun[] {
  const parsed = parse(Servers, content);
  if (parsed === undefined) return [unreadable(file, content)];
  return Object.entries(parsed.mcpServers).map(([name, value]) => {
    const server = Server.safeParse(value).data;
    // A server's environment and headers can change what it does, so everything it has is shown.
    const { command, args = [], url, ...rest } = server ?? {};
    const main = command === undefined ? url : [command, ...args].join(" ");
    const more = Object.keys(rest).length === 0 ? "" : ` ${JSON.stringify(rest)}`;
    return {
      kind: "server",
      name,
      runs: main === undefined ? show(value) : `${main}${more}`,
      file,
    };
  });
}

function settings(file: string, content: string): ProjectRun[] {
  const parsed = parse(Settings, content);
  if (parsed === undefined) return [unreadable(file, content)];
  return Object.entries(parsed).flatMap(([key, value]): ProjectRun[] => {
    const hooks = key === "hooks" ? Hooks.safeParse(value).data : undefined;
    if (hooks === undefined) return [{ kind: "setting", name: key, runs: show(value), file }];
    return Object.entries(hooks).flatMap(([event, matchers]) =>
      matchers.flatMap(({ matcher, hooks: entries }) =>
        entries.map((entry) => ({
          kind: "hook" as const,
          name: matcher === undefined || matcher === "" ? event : `${event} (${matcher})`,
          runs: show(entry),
          file,
        })),
      ),
    );
  });
}

/** The part of a skill, command or agent before its text, when it sets hooks there. */
function hooksInside(file: string, content: string): ProjectRun[] {
  const header = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(content)?.[1];
  if (header === undefined || !/^["']?hooks["']?\s*:/m.test(header)) return [];
  return [{ kind: "hook", name: file, runs: header, file }];
}

async function markdown(folder: string, inside: string): Promise<string[]> {
  const entries = await readdir(join(folder, inside), {
    recursive: true,
    withFileTypes: true,
  }).catch(() => []);
  return entries
    .filter((entry) => !entry.isDirectory() && entry.name.endsWith(".md"))
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
    .toSorted();
}

/**
 * What a project would have Claude Code run or change once it is trusted. This
 * reads the project's files and starts nothing. Every setting is listed, not
 * only those known to run a program, because new ones appear with new versions.
 */
export async function projectRuns(folder: string): Promise<readonly ProjectRun[]> {
  const runs: ProjectRun[] = [];
  const sources = [
    [".mcp.json", servers],
    [join(".claude", "settings.json"), settings],
    [join(".claude", "settings.local.json"), settings],
  ] as const;
  for (const [file, list] of sources) {
    const content = await read(join(folder, file));
    if (content !== undefined) runs.push(...list(file, content));
  }
  for (const inside of ["skills", "commands", "agents"]) {
    for (const file of await markdown(folder, join(".claude", inside))) {
      const content = await read(join(folder, file));
      if (content !== undefined) runs.push(...hooksInside(file, content));
    }
  }
  return runs;
}
