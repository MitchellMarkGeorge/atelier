import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { AgentEvent } from "@atelier/protocol";
import { describe, expect, it } from "vitest";

import { normaliser } from "./normalise.ts";
import { readRecording } from "./recording.ts";

const folder = fileURLToPath(new URL("../recordings/", import.meta.url));
const names = readdirSync(folder)
  .filter((file) => file.endsWith(".jsonl"))
  .map((file) => file.replace(/\.jsonl$/, ""));

async function events(name: string): Promise<AgentEvent[]> {
  const recording = await readRecording(`${folder}${name}.jsonl`);
  const toEvents = normaliser();
  return recording.messages.flatMap((message) => toEvents(message));
}

describe("recorded sessions", () => {
  it("are present", () => {
    expect(names).toContain("ability-permissionRequests");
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

describe("a turn that runs a command", () => {
  it("has a tool call with its result, and ends", async () => {
    const replayed = await events("ability-permissionRequests");
    const call = replayed.find((event) => event.type === "tool.call");
    const result = replayed.find((event) => event.type === "tool.result");

    expect(replayed[0]).toMatchObject({ type: "session.started", folder: "/work/permission" });
    expect(call).toMatchObject({ tool: "Bash" });
    expect(result).toMatchObject({ toolCallId: call?.toolCallId, failed: false });
    expect(replayed.at(-1)).toMatchObject({ type: "turn.ended", outcome: "completed" });
  });
});

describe("a deferred action", () => {
  it("ends the turn, and the resumed turn carries its result", async () => {
    const replayed = await events("ability-heldApproval");
    const ends = replayed.filter((event) => event.type === "turn.ended");

    // The same command held three times, then answered three ways from a new process.
    expect(ends.slice(0, 3).map((event) => event.outcome)).toEqual(["held", "held", "held"]);
    expect(replayed.filter((event) => event.type === "action.held")).toHaveLength(3);
    expect(replayed.some((event) => event.type === "tool.result" && !event.failed)).toBe(true);
  });
});

describe("subagents", () => {
  it("each start has an end, and what a subagent does names the call that started it", async () => {
    const replayed = await events("ability-subagents");
    const started = replayed.filter((event) => event.type === "subagent.started");
    const ended = replayed.filter((event) => event.type === "subagent.ended");

    expect(started).toHaveLength(2);
    expect(ended.map((event) => event.subagentId).toSorted()).toEqual(
      started.map((event) => event.subagentId).toSorted(),
    );
    const calls = started.map((event) => event.toolCallId);
    const inside = replayed.filter(
      (event) => event.type === "tool.call" && event.parentToolCallId !== undefined,
    );
    expect(inside.length).toBeGreaterThan(0);
    for (const event of inside) {
      expect(calls).toContain(event.type === "tool.call" ? event.parentToolCallId : undefined);
    }
  });

  it("one stopped alone ends as stopped while the other completes", async () => {
    const replayed = await events("ability-stopSubagent");
    const outcomes = replayed
      .filter((event) => event.type === "subagent.ended")
      .map((event) => event.outcome);

    expect(outcomes.toSorted()).toEqual(["completed", "stopped"]);
  });
});

describe("a plan and a question", () => {
  it("arrive as calls to their own tools", async () => {
    const plan = await events("ability-planMode");
    const question = await events("ability-questions");

    expect(plan.some((event) => event.type === "tool.call" && event.tool === "ExitPlanMode")).toBe(
      true,
    );
    expect(
      question.some((event) => event.type === "tool.call" && event.tool === "AskUserQuestion"),
    ).toBe(true);
  });
});

describe("a failing test run piped into another command", () => {
  it("comes back as not failed", async () => {
    const replayed = await events("ability-pipedFailures");
    const results = replayed.filter((event) => event.type === "tool.result");

    expect(results.map((event) => event.failed)).toEqual([false]);
  });
});

describe("a turn that needed thinking", () => {
  it("has a reasoning summary", async () => {
    const replayed = await events("ability-reasoningSummaries");

    expect(replayed.some((event) => event.type === "reasoning")).toBe(true);
  });
});
