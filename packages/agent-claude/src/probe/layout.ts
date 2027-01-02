import type { ProjectLayout } from "@atelier/agent-testing";

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Where Claude Code keeps what a project gives it. */
export const layout: ProjectLayout = {
  skill: (name, description, instructions) => ({
    [`.claude/skills/${name}/SKILL.md`]: `---\nname: ${name}\ndescription: ${description}\n---\n\n${instructions}\n`,
  }),
  command: (name, instructions) => ({
    files: { [`.claude/commands/${name}.md`]: `${instructions}\n` },
    prompt: `/${name}`,
  }),
  hook: (shell) => ({
    ".claude/settings.json": json({
      hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: shell }] }] },
    }),
  }),
  servers: (servers) => ({ ".mcp.json": json({ mcpServers: servers }) }),
  // The person's own file. The list in the project's `settings.json` is not used until the folder is trusted,
  // and neither is this one when it is committed.
  allowed: (program) => ({
    ".claude/settings.local.json": json({ permissions: { allow: [`Bash(${program}:*)`] } }),
  }),
};
