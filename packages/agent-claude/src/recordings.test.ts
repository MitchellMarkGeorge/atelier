import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { AgentEvent } from "@atelier/protocol";
import { describe, expect, it } from "vitest";

import { normalise } from "./normalise.ts";
import { readRecording } from "./recording.ts";

const folder = fileURLToPath(new URL("../recordings/", import.meta.url));
const names = readdirSync(folder)
  .filter((file) => file.endsWith(".jsonl"))
  .map((file) => file.replace(/\.jsonl$/, ""));

async function events(name: string): Promise<AgentEvent[]> {
  const recording = await readRecording(`${folder}${name}.jsonl`);
  return recording.messages.flatMap((message) => normalise(message));
}

describe("recorded sessions", () => {
  it("are present", () => {
    expect(names).toContain("basic-turn");
  });

  it.each(names)("%s replays into events the protocol accepts", async (name) => {
    const replayed = await events(name);

    expect(replayed.length).toBeGreaterThan(0);
    for (const event of replayed) expect(AgentEvent.parse(event)).toEqual(event);
    expect(replayed.some((event) => event.type === "turn.ended")).toBe(true);
  });

  // The repository is public. A recording must not say whose computer made it.
  it.each(names)("%s holds nothing personal", async (name) => {
    const text = await readFile(`${folder}${name}.jsonl`, "utf8");
    const ids = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? [];
    const addresses = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];

    expect(ids.filter((id) => !id.startsWith("00000000-0000-4000-8000-"))).toEqual([]);
    expect(addresses.filter((address) => !address.endsWith("@example.com"))).toEqual([]);
    expect(text).not.toMatch(/\/root\/|\/Users\/|\/home\/(?!user\/)/);
    expect(text).not.toMatch(/sk-ant-|gh[pousr]_[A-Za-z0-9]{20,}/);
    expect(text).not.toMatch(/"signature":"(?!removed")/);
  });
});

describe("the basic turn", () => {
  it("has a reasoning summary and a tool call with its result", async () => {
    const replayed = await events("basic-turn");
    const call = replayed.find((event) => event.type === "tool.call");
    const result = replayed.find((event) => event.type === "tool.result");

    expect(replayed[0]).toMatchObject({ type: "session.started", folder: "/work/events" });
    expect(replayed.some((event) => event.type === "reasoning")).toBe(true);
    expect(call).toMatchObject({ tool: "Bash" });
    expect(result).toMatchObject({ toolCallId: call?.toolCallId, failed: false });
    expect(replayed.at(-1)).toMatchObject({ type: "turn.ended", outcome: "completed" });
  });
});

describe("a deferred action", () => {
  it("ends the turn, and the resumed turn carries its result", async () => {
    const replayed = await events("hook-defer-then-allow");
    const ends = replayed.filter((event) => event.type === "turn.ended");

    expect(ends[0]).toMatchObject({ reason: "tool_deferred" });
    expect(ends).toHaveLength(2);
    expect(replayed.some((event) => event.type === "tool.result" && !event.failed)).toBe(true);
  });
});
