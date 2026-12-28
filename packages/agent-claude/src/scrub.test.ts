import { describe, expect, it } from "vitest";

import { joinPieces, scrubber } from "./scrub.ts";

const clean = scrubber({
  folders: [
    ["/Users/ada", "/home/user"],
    ["/Users/ada/tmp/run-1", "/work"],
  ],
  secrets: ["adas-laptop", "vm"],
});

describe("scrubber", () => {
  it("renames folders, the longest match first", () => {
    expect(clean({ cwd: "/Users/ada/tmp/run-1/repo", home: "/Users/ada/.claude" })).toEqual({
      cwd: "/work/repo",
      home: "/home/user/.claude",
    });
  });

  it("gives the same stand-in for the same id, and a different one for another", () => {
    const first = "3e0359cc-0b18-5194-ad3c-981aaec4882f";
    const second = "b2729a2c-7713-4f8c-83ae-895f9917ee01";
    expect(clean([first, second, `resume ${first}`])).toEqual([
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000002",
      "resume 00000000-0000-4000-8000-000000000001",
    ]);
  });

  it("removes addresses, tokens and the machine's name", () => {
    expect(clean("ada@example.org on adas-laptop with sk-ant-api03-abcdefgh12345678")).toBe(
      "person@example.com on removed with removed-token",
    );
  });

  it("does not replace a secret too short to be told from ordinary text", () => {
    expect(clean("toolu_01vmX")).toBe("toolu_01vmX");
  });

  it("removes values that say who is signed in, whatever they hold", () => {
    expect(
      clean({ account: { email: "x", organization: "Ada Ltd", subscriptionType: "max" } }),
    ).toEqual({
      account: { email: "removed", organization: "removed", subscriptionType: "max" },
    });
  });

  it("hides how much of the plan is used, and the user's number in a temporary folder", () => {
    expect(clean({ utilization: 0.93, output_file: "/tmp/claude-501/task.txt" })).toEqual({
      utilization: 0.25,
      output_file: "/tmp/claude-0/task.txt",
    });
  });

  it("keeps only what a test installed in lists of what the machine has", () => {
    const init = {
      skills: ["my-private-skill", "atelier-test-skill"],
      mcp_servers: [{ name: "company-internal" }, { name: "atelier-test-server" }],
      tools: ["Bash", "mcp__company-internal__query", "mcp__atelier-test-server__echo"],
    };
    expect(clean(init)).toEqual({
      skills: ["atelier-test-skill"],
      mcp_servers: [{ name: "atelier-test-server" }],
      tools: ["Bash", "mcp__atelier-test-server__echo"],
    });
  });
});

const piece = (index: number, delta: Record<string, string>, parent: string | null = null) => ({
  type: "stream_event",
  parent_tool_use_id: parent,
  event: { type: "content_block_delta", index, delta },
});
const stop = (index: number) => ({
  type: "stream_event",
  parent_tool_use_id: null,
  event: { type: "content_block_stop", index },
});

describe("joinPieces", () => {
  it("joins the pieces of one block, so a folder split across them is cleaned", () => {
    const joined = joinPieces([
      piece(0, { type: "input_json_delta", partial_json: '{"file_path":"/Users/a' }),
      { type: "system", subtype: "status" },
      piece(0, { type: "input_json_delta", partial_json: 'da/tmp/run-1/note.txt"}' }),
      stop(0),
    ]);

    expect(joined).toHaveLength(3);
    expect(clean(joined[0])).toMatchObject({
      event: { delta: { partial_json: '{"file_path":"/work/note.txt"}' } },
    });
  });

  it("keeps blocks apart: another block, another kind, another writer, or after a stop", () => {
    const messages = [
      piece(0, { type: "thinking_delta", thinking: "a" }),
      piece(0, { type: "signature_delta", signature: "s" }),
      piece(1, { type: "text_delta", text: "b" }),
      piece(1, { type: "text_delta", text: "c" }, "toolu_1"),
      stop(1),
      piece(1, { type: "text_delta", text: "d" }),
    ];

    expect(joinPieces(messages)).toHaveLength(6);
  });
});
