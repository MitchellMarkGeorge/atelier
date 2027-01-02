import { appendFile, chmod, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import type { Program } from "./program.ts";

/**
 * A program that stands in for Claude Code in tests. The Agent SDK starts it
 * as it would the real one, and it answers each prompt with the next recorded
 * turn. So the whole way from a runner to a program of its own can be tested,
 * and killed, without a model.
 */

const Turn = z.object({
  /** Claude Code's messages for one prompt. */
  messages: z.array(z.unknown()),
  /** Stop after this many of them and stay busy, until someone ends the program. */
  holdAfter: z.number().optional(),
});
const Turns = z.array(Turn);

/** What the program was started with, and each prompt it got. */
export const Seen = z.union([
  z.object({ started: z.array(z.string()) }),
  z.object({ prompt: z.string() }),
]);
export type Seen = z.infer<typeof Seen>;

const files = (folder: string) => ({
  turns: join(folder, "turns.json"),
  seen: join(folder, "seen.jsonl"),
});

/** Divides a recording into its turns. Each ends with a `result`. */
export function recordedTurns(messages: readonly unknown[]): unknown[][] {
  const turns: unknown[][] = [[]];
  for (const message of messages) {
    turns.at(-1)?.push(message);
    if (z.looseObject({ type: z.literal("result") }).safeParse(message).success) turns.push([]);
  }
  return turns.filter((turn) => turn.length > 0);
}

/** Writes a stand-in to `folder` that plays `turns`, one for each prompt, also across restarts. */
export async function replayProgram(
  folder: string,
  turns: z.infer<typeof Turns>,
): Promise<Program> {
  const path = join(folder, "claude");
  const script = [process.execPath, fileURLToPath(import.meta.url), folder]
    .map((part) => `'${part.replaceAll("'", `'\\''`)}'`)
    .join(" ");
  await writeFile(files(folder).turns, JSON.stringify(turns));
  await writeFile(
    path,
    `#!/bin/sh\n[ "$1" = --version ] && echo "2.1.358 (Claude Code)" && exit\nexec ${script} "$@"\n`,
  );
  await chmod(path, 0o755);
  return { path, version: "2.1.358", supported: true };
}

/** Everything a stand-in was told so far. */
export async function replaySeen(folder: string): Promise<Seen[]> {
  const text = await readFile(files(folder).seen, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => Seen.parse(JSON.parse(line)));
}

const Incoming = z.union([
  z.looseObject({
    type: z.literal("control_request"),
    request_id: z.string(),
    request: z.looseObject({ subtype: z.string() }),
  }),
  z.looseObject({ type: z.literal("user"), message: z.looseObject({ content: z.string() }) }),
]);

function say(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

async function play(folder: string, started: string[]): Promise<void> {
  const turns = Turns.parse(JSON.parse(await readFile(files(folder).turns, "utf8")));
  const note = (seen: Seen) => appendFile(files(folder).seen, `${JSON.stringify(seen)}\n`);
  await note({ started });
  // Ends when the other side closes, as Claude Code does.
  for await (const line of createInterface({ input: process.stdin })) {
    const incoming = Incoming.safeParse(JSON.parse(line)).data;
    if (incoming?.type === "control_request") {
      const response = {
        commands: [],
        models: [],
        account: {},
        // The Agent SDK ends a session whose sandbox or hooks are not confirmed.
        settings_applied: true,
        hook_on_failure_supported: true,
      };
      say({
        type: "control_response",
        response: { subtype: "success", request_id: incoming.request_id, response },
      });
    } else if (incoming?.type === "user") {
      const before = (await replaySeen(folder)).filter((seen) => "prompt" in seen).length;
      await note({ prompt: incoming.message.content });
      const turn = turns[before];
      for (const message of turn?.messages.slice(0, turn.holdAfter) ?? []) say(message);
    }
  }
}

const [, main, folder, ...started] = process.argv;
if (main === fileURLToPath(import.meta.url) && folder !== undefined) await play(folder, started);
