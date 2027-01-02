import { describe, expect, it } from "vitest";

import { itemEvents, limitEvents, toolName, usageBetween } from "./normalise.ts";

describe("turning Codex's items into events", () => {
  it("reports a command when it starts and when it ends", () => {
    const item = {
      type: "commandExecution",
      id: "exec-1",
      command: "/bin/bash -lc 'ls'",
      cwd: "/work",
    };
    expect(itemEvents("started", { ...item, status: "inProgress" })).toEqual([
      {
        type: "tool.call",
        toolCallId: "exec-1",
        tool: "shell",
        input: { command: item.command, cwd: "/work" },
      },
    ]);
    expect(
      itemEvents("completed", {
        ...item,
        status: "completed",
        exitCode: 0,
        aggregatedOutput: "a\n",
      }),
    ).toEqual([{ type: "tool.result", toolCallId: "exec-1", failed: false, output: "a\n" }]);
  });

  it("says a command failed when it ended with anything but nought", () => {
    const [result] = itemEvents("completed", {
      type: "commandExecution",
      id: "exec-1",
      status: "failed",
      exitCode: 3,
      aggregatedOutput: "no\n",
    });
    expect(result).toMatchObject({ failed: true, output: "no\n" });
  });

  it("names the helper's tool call on what a helper does", () => {
    expect(
      itemEvents("completed", { type: "agentMessage", id: "m1", text: "hello" }, "call-1"),
    ).toEqual([{ type: "message", messageId: "m1", text: "hello", parentToolCallId: "call-1" }]);
  });

  it("joins the parts of a reasoning summary, and leaves an empty one out", () => {
    expect(
      itemEvents("completed", { type: "reasoning", id: "r1", summary: ["one", "two"] }),
    ).toEqual([{ type: "reasoning", messageId: "r1", summary: "one\n\ntwo" }]);
    expect(itemEvents("completed", { type: "reasoning", id: "r1", summary: [] })).toEqual([]);
  });

  it("leaves a question sent as a message to the adapter", () => {
    const item = {
      type: "agentMessage",
      id: "m1",
      text: "Red or blue?",
      questions: [{ title: "Red or blue?" }],
    };
    expect(itemEvents("completed", item)).toEqual([]);
  });

  it("ignores what it does not know, and what is not an item", () => {
    expect(itemEvents("completed", { type: "somethingNew", id: "x" })).toEqual([]);
    expect(itemEvents("completed", "nonsense")).toEqual([]);
  });

  it("gives a hook's tool names as Atelier's", () => {
    expect(toolName("Bash")).toBe("shell");
    expect(toolName("apply_patch")).toBe("apply_patch");
    expect(toolName("mcp__files__read")).toBe("mcp__files__read");
  });
});

describe("tokens and limits", () => {
  it("reports what one turn used, from the thread's totals", () => {
    const before = { inputTokens: 100, outputTokens: 7, cachedInputTokens: 40 };
    const after = { inputTokens: 300, outputTokens: 21, cachedInputTokens: 120 };
    expect(usageBetween(before, after)).toEqual({
      type: "usage",
      inputTokens: 200,
      outputTokens: 14,
      cacheReadTokens: 80,
      cacheWriteTokens: 0,
    });
    expect(usageBetween(undefined, before)).toMatchObject({ inputTokens: 100, outputTokens: 7 });
  });

  it("reports each limit there is, as a share from nought to one", () => {
    const limits = {
      rateLimits: {
        primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: 1_730_947_200 },
        secondary: null,
        rateLimitReachedType: null,
      },
    };
    expect(limitEvents(limits)).toEqual([
      {
        type: "rate-limit",
        status: "allowed",
        window: "300 minutes",
        resetsAt: 1_730_947_200,
        used: 0.25,
      },
    ]);
    expect(limitEvents({})).toEqual([]);
  });
});
