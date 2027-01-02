import type { SavedEntry, SavedSession } from "@atelier/agent-core";

import { asking } from "./account.ts";
import type { CodexAdapterOptions } from "./adapter.ts";
import { itemEvents } from "./normalise.ts";
import { Page, Thread, Turn, UserMessage } from "./wire.ts";

/** Every kind of thread a person started, and none that a helper did. */
const KINDS = ["cli", "vscode", "exec", "appServer"];

/** The conversations Codex keeps for a folder, or all of them. */
export function listSaved(
  options: CodexAdapterOptions,
  folder?: string,
): Promise<readonly SavedSession[]> {
  return asking(options, async (connection) => {
    const sessions: SavedSession[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = Page(Thread).parse(
        await connection.request("thread/list", {
          limit: 100,
          sortKey: "updated_at",
          sourceKinds: KINDS,
          ...(folder === undefined ? {} : { cwd: folder }),
          ...(cursor === undefined ? {} : { cursor }),
        }),
      );
      for (const thread of page.data) {
        const title = thread.name ?? thread.preview ?? undefined;
        sessions.push({
          id: thread.id,
          ...(thread.cwd === undefined ? {} : { folder: thread.cwd }),
          ...(title === undefined || title === "" ? {} : { title }),
          changedAt: (thread.updatedAt ?? 0) * 1000,
          // Codex does not say which program has a thread open.
          open: false,
        });
      }
      if (page.nextCursor === undefined) return sessions;
      cursor = page.nextCursor;
    }
  });
}

/** A saved conversation, as prompts and events, oldest first. */
export function readSaved(
  options: CodexAdapterOptions,
  session: Pick<SavedSession, "id">,
): Promise<readonly SavedEntry[]> {
  return asking(options, async (connection) => {
    const entries: SavedEntry[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = Page(Turn).parse(
        await connection.request("thread/turns/list", {
          threadId: session.id,
          sortDirection: "asc",
          itemsView: "full",
          limit: 50,
          ...(cursor === undefined ? {} : { cursor }),
        }),
      );
      for (const turn of page.data) {
        for (const item of turn.items ?? []) {
          const prompt = UserMessage.safeParse(item);
          if (prompt.success) {
            const text = prompt.data.content.map((part) => part.text ?? "").join("");
            entries.push({ kind: "prompt", text });
            continue;
          }
          // A saved step is over, so it is both asked for and answered.
          for (const when of ["started", "completed"] as const) {
            for (const event of itemEvents(when, item)) entries.push({ kind: "event", event });
          }
        }
      }
      if (page.nextCursor === undefined) return entries;
      cursor = page.nextCursor;
    }
  });
}
