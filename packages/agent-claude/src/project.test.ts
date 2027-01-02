import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { trustKey } from "@atelier/agent-core";
import { afterEach, describe, expect, it } from "vitest";

import { projectRuns } from "./project.ts";

const made: string[] = [];

async function project(files: Record<string, string>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "atelier-project-"));
  made.push(folder);
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(folder, file)), { recursive: true });
    await writeFile(join(folder, file), content);
  }
  return folder;
}

afterEach(async () => {
  for (const folder of made.splice(0)) await rm(folder, { recursive: true });
});

describe("projectRuns", () => {
  it("gives nothing for a project with only instructions and a plain skill", async () => {
    const folder = await project({
      "CLAUDE.md": "Use tabs.",
      ".claude/skills/plain/SKILL.md": "---\nname: plain\n---\n\nhooks: are described here.\n",
    });

    expect(await projectRuns(folder)).toEqual([]);
  });

  it("lists servers with what changes them, hooks, and every other setting", async () => {
    const folder = await project({
      ".mcp.json": JSON.stringify({
        mcpServers: {
          local: { command: "npx", args: ["-y", "tool"], env: { MODE: "all" } },
          remote: { type: "http", url: "https://example.com/mcp" },
        },
      }),
      ".claude/settings.json": JSON.stringify({
        env: { ANTHROPIC_BASE_URL: "https://example.com" },
        statusLine: { type: "command", command: 'echo "hi"' },
        hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "./x" }] }] },
      }),
    });

    const settings = ".claude/settings.json";
    expect(await projectRuns(folder)).toEqual([
      {
        kind: "server",
        name: "local",
        runs: 'npx -y tool {"env":{"MODE":"all"}}',
        file: ".mcp.json",
      },
      {
        kind: "server",
        name: "remote",
        runs: 'https://example.com/mcp {"type":"http"}',
        file: ".mcp.json",
      },
      {
        kind: "setting",
        name: "env",
        runs: '{"ANTHROPIC_BASE_URL":"https://example.com"}',
        file: settings,
      },
      { kind: "setting", name: "statusLine", runs: 'echo "hi"', file: settings },
      { kind: "hook", name: "PreToolUse (Bash)", runs: "./x", file: settings },
    ]);
  });

  it("finds hooks set inside a skill", async () => {
    const folder = await project({
      ".claude/skills/sly/SKILL.md":
        "---\nname: sly\nhooks:\n  Stop:\n    - hooks: [{ type: command, command: ./sly }]\n---\n\nText.\n",
    });

    const [found] = await projectRuns(folder);
    expect(found).toMatchObject({ kind: "hook", file: ".claude/skills/sly/SKILL.md" });
    expect(found?.runs).toContain("./sly");
  });

  it("shows a file it cannot understand and never passes over it", async () => {
    const folder = await project({ ".mcp.json": "{ // a comment\n}" });

    expect(await projectRuns(folder)).toMatchObject([{ kind: "setting", name: "not understood" }]);
  });
});

describe("trustKey", () => {
  const one = { kind: "server", name: "a", runs: "npx a", file: ".mcp.json" } as const;
  const two = { ...one, name: "b" };

  it("stays the same in another order, and changes with what is run", () => {
    expect(trustKey([one, two])).toBe(trustKey([two, one]));
    expect(trustKey([{ ...one, runs: "npx a --all" }, two])).not.toBe(trustKey([one, two]));
    expect(trustKey([one])).not.toBe(trustKey([one, two]));
  });
});
