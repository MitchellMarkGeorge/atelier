import { readFile, readdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { getSessionMessages, listSessions } from "@anthropic-ai/claude-agent-sdk";
import type { SavedEntry, SavedSession } from "@atelier/agent-core";
import { z } from "zod";

import { normalise } from "./normalise.ts";

/** Claude Code's own folder. */
export function configFolder(): string {
  return process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude");
}

/** What Claude Code keeps about each of its processes that has a session open. Not documented. */
const OpenSession = z.looseObject({
  pid: z.number(),
  sessionId: z.string(),
  /** `cli` for a terminal. */
  entrypoint: z.string().optional(),
});

function running(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // The process is there and belongs to someone else.
    return z.looseObject({ code: z.literal("EPERM") }).safeParse(error).success;
  }
}

/** The sessions that are open now. A file left by a process that died does not count. */
export async function openSessions(): Promise<Array<z.infer<typeof OpenSession>>> {
  const folder = join(configFolder(), "sessions");
  const found: Array<z.infer<typeof OpenSession>> = [];
  for (const file of await readdir(folder).catch(() => [])) {
    if (!file.endsWith(".json")) continue;
    try {
      const parsed = OpenSession.safeParse(JSON.parse(await readFile(join(folder, file), "utf8")));
      if (parsed.success && running(parsed.data.pid)) found.push(parsed.data);
    } catch {
      // A file being written, or one that is not JSON, is not an open session.
    }
  }
  return found;
}

export async function savedSessions(folder?: string): Promise<readonly SavedSession[]> {
  const sessions = await listSessions(folder === undefined ? {} : { dir: folder });
  const open = new Set((await openSessions()).map((session) => session.sessionId));
  return sessions.map((session) => ({
    id: session.sessionId,
    ...(session.cwd === undefined ? {} : { folder: session.cwd }),
    title: session.customTitle ?? session.summary,
    changedAt: session.lastModified,
    open: open.has(session.sessionId),
  }));
}

const Prompt = z.looseObject({ content: z.string() });

export async function readSaved(
  session: Pick<SavedSession, "id" | "folder">,
): Promise<readonly SavedEntry[]> {
  const messages = await getSessionMessages(
    session.id,
    session.folder === undefined ? {} : { dir: session.folder },
  );
  return messages.flatMap((message): SavedEntry[] => {
    const prompt = message.type === "user" ? Prompt.safeParse(message.message) : undefined;
    if (prompt?.success === true) return [{ kind: "prompt", text: prompt.data.content }];
    return normalise(message).map((event) => ({ kind: "event", event }));
  });
}

/** The name Claude Code gives a project's own folder: its path, with dashes for everything else. */
export function projectName(folder: string): string {
  return folder.replaceAll(/[^A-Za-z0-9]/g, "-");
}

/** Removes the sessions Claude Code saved for a test's temporary folder and those inside it. */
export async function forgetSessions(root: string): Promise<void> {
  const projects = join(configFolder(), "projects");
  const prefix = projectName(root);
  for (const entry of await readdir(projects).catch(() => [])) {
    if (entry.startsWith(prefix)) await rm(join(projects, entry), { recursive: true, force: true });
  }
}
