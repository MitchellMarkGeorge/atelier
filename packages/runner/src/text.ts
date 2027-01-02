import { createHash } from "node:crypto";

/** The start and the end of a long output are kept: how it began, and how it went wrong. */
const KEPT_START = 48_000;
const KEPT_END = 16_000;

/** Takes the middle out of an output that is too long to keep. */
export function cutOutput(output: string): { output: string; omitted?: number } {
  const omitted = output.length - KEPT_START - KEPT_END;
  if (omitted <= 0) return { output };
  return { output: `${output.slice(0, KEPT_START)}\n…\n${output.slice(-KEPT_END)}`, omitted };
}

const TITLE_LENGTH = 60;

/** A name for a session until it gets a better one: the start of its first prompt. */
export function titleFrom(prompt: string | undefined): string {
  const line = (prompt ?? "").trim().split("\n", 1)[0]?.replaceAll(/\s+/g, " ").trim() ?? "";
  if (line === "") return "New session";
  if (line.length <= TITLE_LENGTH) return line;
  const cut = line.slice(0, TITLE_LENGTH);
  const space = cut.lastIndexOf(" ");
  return `${space > TITLE_LENGTH / 2 ? cut.slice(0, space) : cut}…`;
}

/** JSON that is the same text whatever order the fields were written in. */
export function sameText(value: unknown): string {
  return (
    JSON.stringify(value, (_, part: unknown) =>
      typeof part === "object" && part !== null && !Array.isArray(part)
        ? Object.fromEntries(Object.entries(part).toSorted(([a], [b]) => (a < b ? -1 : 1)))
        : part,
    ) ?? "null"
  );
}

export function fingerprint(name: string, input: unknown): string {
  return createHash("sha256")
    .update(sameText([name, input]))
    .digest("hex");
}
