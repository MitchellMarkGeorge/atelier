import { AgentEvent } from "@atelier/protocol";
import { describe, expect, it } from "vitest";

import { normalise } from "./normalise.ts";

describe("normalise", () => {
  it("gives no events for a message it does not know", () => {
    expect(normalise({ type: "something_new", value: 1 })).toEqual([]);
    expect(normalise("not a message")).toEqual([]);
  });

  it("turns each block of a reply into its own event", () => {
    const events = normalise({
      type: "assistant",
      parent_tool_use_id: null,
      message: {
        id: "msg_1",
        content: [
          { type: "thinking", thinking: "Working it out.", signature: "x" },
          { type: "text", text: "Done." },
          { type: "tool_use", id: "toolu_1", name: "Bash", input: { command: "ls" } },
        ],
      },
    });

    expect(events).toEqual([
      { type: "reasoning", messageId: "msg_1", summary: "Working it out." },
      { type: "message", messageId: "msg_1", text: "Done." },
      {
        type: "tool.call",
        toolCallId: "toolu_1",
        tool: "Bash",
        input: { command: "ls" },
        action: { kind: "command", target: "ls" },
      },
    ]);
  });

  it("marks what a subagent did with the tool call that started it", () => {
    const [event] = normalise({
      type: "assistant",
      parent_tool_use_id: "toolu_parent",
      message: { id: "msg_2", content: [{ type: "text", text: "Looking." }] },
    });

    expect(event).toMatchObject({ parentToolCallId: "toolu_parent" });
  });

  it.each([
    ["Read", { file_path: "a.ts" }, { kind: "read", target: "a.ts" }],
    ["Grep", { pattern: "total", path: "src" }, { kind: "read", target: "total" }],
    ["Write", { file_path: "a.ts", content: "" }, { kind: "change", target: "a.ts" }],
    ["mcp__tickets__find", { command: 1 }, { kind: "tool" }],
    ["Bash", undefined, { kind: "command" }],
  ])("says what %s does in words every agent shares", (name, input, action) => {
    const [event] = normalise({
      type: "assistant",
      message: { id: "msg_1", content: [{ type: "tool_use", id: "toolu_1", name, input }] },
    });

    expect(event).toMatchObject({ action });
  });

  it("reads a failed tool result whose content is a list of blocks", () => {
    const events = normalise({
      type: "user",
      message: {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "toolu_1",
            is_error: true,
            content: [{ type: "text", text: "Refused." }],
          },
        ],
      },
    });

    expect(events).toEqual([
      { type: "tool.result", toolCallId: "toolu_1", failed: true, output: "Refused." },
    ]);
  });

  it("reads a limit with only a status", () => {
    const events = normalise({ type: "rate_limit_event", rate_limit_info: { status: "allowed" } });

    expect(events).toEqual([{ type: "rate-limit", status: "allowed" }]);
    expect(AgentEvent.parse(events[0])).toEqual(events[0]);
  });

  it("ends a turn as failed when the result is an error", () => {
    const events = normalise({ type: "result", subtype: "error_during_execution", is_error: true });

    expect(events).toEqual([
      { type: "turn.ended", outcome: "failed", reason: "error_during_execution" },
    ]);
  });
});
