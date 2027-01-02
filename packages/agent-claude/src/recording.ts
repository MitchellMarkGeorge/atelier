import { readFile, writeFile } from "node:fs/promises";

import { z } from "zod";

/** The version of the Agent SDK in the catalog. Written into each recording. */
export const SDK_VERSION = "0.3.358";

/** A session with Claude Code, kept so tests can replay it without spending tokens. */
export const Recording = z.object({
  /** The format of this file. */
  recording: z.literal(1),
  /** What the session shows. */
  name: z.string().min(1),
  /** The version of Claude Code that produced it. */
  program: z.string().min(1),
  /** The version of the Agent SDK that drove it. */
  sdk: z.string().min(1),
  /** Claude Code's messages, in the order they arrived. */
  messages: z.array(z.unknown()),
});

export type Recording = z.infer<typeof Recording>;

const Header = Recording.omit({ messages: true });

/** One JSON value per line: the header first, then each message. */
export async function writeRecording(path: string, recording: Recording): Promise<void> {
  const { messages, ...header } = recording;
  const lines = [header, ...messages].map((line) => JSON.stringify(line));
  await writeFile(path, `${lines.join("\n")}\n`);
}

export async function readRecording(path: string): Promise<Recording> {
  const lines = (await readFile(path, "utf8")).split("\n").filter((line) => line !== "");
  const [header, ...messages] = lines.map((line): unknown => JSON.parse(line));
  return { ...Header.parse(header), messages };
}
