import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import type { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

/** The two hooks the adapter gives Codex. */
export type HookEvent = "PreToolUse" | "PermissionRequest";

/** What Codex tells a hook about the action. Its format is close to Claude Code's. */
const HookInput = z.looseObject({
  session_id: z.string().optional(),
  /** The helper that acts, by its thread. Missing when the conversation itself does. */
  agent_id: z.string().optional(),
  tool_name: z.string().optional(),
  tool_input: z.unknown().optional(),
  tool_use_id: z.string().optional(),
});
export type HookInput = z.infer<typeof HookInput>;

const Call = z.object({ event: z.enum(["PreToolUse", "PermissionRequest"]), input: z.string() });

/** `deny` carries the words the agent is given. */
export type HookAnswer = "allow" | { readonly deny: string };

export interface HookServer {
  /** What follows `-c` on Codex's command line to give it the hooks. */
  readonly setting: string;
  close(): Promise<void>;
}

/** A hook may wait a day for a person. Codex's own limit is ten minutes. */
const WAIT_SECONDS = 86_400;

/** A string as TOML writes it. JSON's quoting is a subset of TOML's. */
const toml = (text: string): string => JSON.stringify(text);

/** Quotes one word for the shell Codex runs the hook with. */
const shell = (word: string): string => `'${word.replaceAll("'", `'\\''`)}'`;

function output(event: HookEvent, answer: HookAnswer): string {
  if (event === "PreToolUse") {
    // An empty answer lets the action go on. Codex does not accept an explicit "allow" here.
    if (answer === "allow") return "{}";
    return JSON.stringify({
      hookSpecificOutput: {
        hookEventName: event,
        permissionDecision: "deny",
        permissionDecisionReason: answer.deny,
      },
    });
  }
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: event,
      decision:
        answer === "allow" ? { behavior: "allow" } : { behavior: "deny", message: answer.deny },
    },
  });
}

/**
 * Listens for Codex's hooks on a socket only this session knows. `decide` is
 * asked about each action. If it throws, the hook fails and the action does
 * not run.
 */
export async function hookServer(
  events: readonly HookEvent[],
  decide: (event: HookEvent, input: HookInput) => Promise<HookAnswer>,
): Promise<HookServer> {
  const folder = await mkdtemp(join(tmpdir(), "atelier-codex-"));
  const socket = join(folder, "hooks.sock");
  const links = new Set<Socket>();
  const server = createServer((link) => {
    let text = "";
    links.add(link);
    link.on("close", () => links.delete(link));
    link.on("error", () => undefined);
    link.on("data", (chunk: Buffer) => {
      text += chunk.toString();
      if (!text.includes("\n")) return;
      void (async () => {
        try {
          const call = Call.parse(JSON.parse(text));
          const input = HookInput.parse(JSON.parse(call.input));
          link.end(
            JSON.stringify({
              output: output(call.event, await decide(call.event, input)),
              exit: 0,
            }),
          );
        } catch {
          link.end(JSON.stringify({ exit: 2 }));
        }
      })();
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(socket, resolve);
  });

  const client = fileURLToPath(new URL("./hook-client.ts", import.meta.url));
  const command = (event: HookEvent): string =>
    [process.execPath, client, socket, event].map(shell).join(" ");
  const entry = (event: HookEvent): string =>
    `${event}=[{hooks=[{type="command",command=${toml(command(event))},timeout=${WAIT_SECONDS},onFailure="block"}]}]`;

  return {
    setting: `hooks={${events.map(entry).join(",")}}`,
    async close() {
      // A hook still waiting for its answer fails when its link goes, and Codex takes that as no.
      for (const link of links) link.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(folder, { recursive: true, force: true });
    },
  };
}
