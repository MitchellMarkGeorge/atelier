import { homedir, hostname } from "node:os";

import { z } from "zod";

import { projectName } from "./sessions.ts";

/**
 * Cleans a recorded session before it is committed. The repository is public,
 * so a recording must not say whose computer it was made on or hold anything
 * that could be used again: no account, no address, no session that could be
 * resumed, no machine name and no home folder.
 */

export interface ScrubOptions {
  /** Folders to rename, longest first: the home folder, the temporary folder. */
  readonly folders: ReadonlyArray<readonly [from: string, to: string]>;
  /** Other exact strings to remove, such as the machine's name. */
  readonly secrets?: readonly string[];
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** Keys of well-known shapes: Anthropic, GitHub, and bearer tokens. */
const TOKEN =
  /\b(?:sk-ant-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._-]{20,})/g;

/** Values under these keys are removed whatever they hold. */
const REMOVED_KEYS = new Set([
  "signature",
  "messaging_socket_path",
  "pid",
  "startup_timing",
  "usageScopes",
  "email",
  "emailAddress",
  "organization",
  "organizationName",
  "orgName",
  "accountUuid",
  "organizationUuid",
  "tokenSource",
]);

/** Numbers that say how much of a person's plan is used. They are replaced with one fixed value. */
const PLAN_USE_KEYS = new Set(["utilization"]);
const PLAN_USE = 0.25;

/** Claude Code's own temporary folder is named after the user's number on the machine. */
const USER_NUMBER = /\/claude-\d+\//g;

/** Lists that describe what is installed on the machine. Only entries a test made are kept. */
const INSTALLED_LISTS = new Set([
  "mcp_servers",
  "plugins",
  "skills",
  "slash_commands",
  "agents",
  "commands",
]);

/** A name a test gave to something it made, so it can be told from what the machine had. */
export const TEST_PREFIX = "atelier-";

function name(entry: unknown): string {
  if (typeof entry === "string") return entry;
  if (typeof entry === "object" && entry !== null && "name" in entry) {
    return typeof entry.name === "string" ? entry.name : "";
  }
  return "";
}

/** Returns a function that cleans any value, giving the same stand-in for the same id each time. */
export function scrubber(options: ScrubOptions): (value: unknown) => unknown {
  const ids = new Map<string, string>();
  const folders = options.folders.toSorted((a, b) => b[0].length - a[0].length);
  // A very short string would also be found inside ordinary words, and names nobody.
  const secrets = (options.secrets ?? []).filter((secret) => secret.length >= 4);

  const standIn = (id: string): string => {
    const key = id.toLowerCase();
    let replacement = ids.get(key);
    if (replacement === undefined) {
      replacement = `00000000-0000-4000-8000-${String(ids.size + 1).padStart(12, "0")}`;
      ids.set(key, replacement);
    }
    return replacement;
  };

  const text = (value: string): string => {
    let cleaned = value;
    for (const [from, to] of folders) cleaned = cleaned.replaceAll(from, to);
    for (const secret of secrets) cleaned = cleaned.replaceAll(secret, "removed");
    return cleaned
      .replace(USER_NUMBER, "/claude-0/")
      .replace(TOKEN, "removed-token")
      .replace(EMAIL, "person@example.com")
      .replace(UUID, standIn);
  };

  const clean = (value: unknown, key?: string): unknown => {
    if (key !== undefined && REMOVED_KEYS.has(key)) return "removed";
    if (key !== undefined && PLAN_USE_KEYS.has(key) && typeof value === "number") return PLAN_USE;
    if (typeof value === "string") return text(value);
    if (Array.isArray(value)) {
      const entries =
        key !== undefined && INSTALLED_LISTS.has(key)
          ? value.filter((entry) => name(entry).startsWith(TEST_PREFIX))
          : key === "tools"
            ? value.filter(
                (entry) => !name(entry).startsWith("mcp__") || name(entry).includes(TEST_PREFIX),
              )
            : value;
      return entries.map((entry) => clean(entry));
    }
    if (typeof value === "object" && value !== null) {
      return Object.fromEntries(
        Object.entries(value).map(([entryKey, entry]) => [text(entryKey), clean(entry, entryKey)]),
      );
    }
    return value;
  };

  return (value) => clean(value);
}

/** Cleans what was recorded on this machine, in tests that worked under `root`. */
export function machineScrubber(root: string): (value: unknown) => unknown {
  return scrubber({
    folders: [
      [root, "/work"],
      [projectName(root), "-work"],
      [homedir(), "/home/user"],
    ],
    secrets: [hostname()],
  });
}

const Piece = z.looseObject({
  type: z.literal("stream_event"),
  parent_tool_use_id: z.string().nullish(),
  event: z.looseObject({
    type: z.string(),
    index: z.number().optional(),
    delta: z
      .looseObject({
        type: z.string(),
        text: z.string().optional(),
        thinking: z.string().optional(),
        partial_json: z.string().optional(),
      })
      .optional(),
  }),
});

/**
 * Joins the pieces a block of text is streamed in into one piece per block.
 * A folder or an address can be split across two pieces, where no cleaning
 * would find it, so this runs before `scrubber`. The order of blocks and the
 * text they add up to stay the same.
 */
export function joinPieces(messages: readonly unknown[]): unknown[] {
  const joined: unknown[] = [];
  // The piece each open block is being gathered into, by who is writing and which block.
  const open = new Map<string, z.infer<typeof Piece>>();
  for (const message of messages) {
    const piece = Piece.safeParse(message);
    if (!piece.success) {
      joined.push(message);
      continue;
    }
    const { event } = piece.data;
    const key = `${piece.data.parent_tool_use_id ?? ""}:${event.index ?? ""}`;
    if (event.type === "content_block_delta" && event.delta !== undefined) {
      const earlier = open.get(key)?.event.delta;
      if (earlier?.type === event.delta.type) {
        for (const part of ["text", "thinking", "partial_json"] as const) {
          const more = event.delta[part];
          if (more !== undefined) earlier[part] = (earlier[part] ?? "") + more;
        }
        continue;
      }
      open.set(key, piece.data);
    } else if (event.type === "content_block_stop") {
      open.delete(key);
    }
    joined.push(piece.data);
  }
  return joined;
}
