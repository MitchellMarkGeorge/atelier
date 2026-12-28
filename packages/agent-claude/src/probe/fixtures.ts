/** Files the tests put in a temporary repository. Everything a test installs is named `atelier-…`. */

/**
 * A project with an instruction file, a skill, a slash command and a hook of its own.
 * The skill is `<tag>-skill` and the command `<tag>-hello`, so two projects can be told apart.
 */
export function projectFiles(tag: string): Record<string, string> {
  return {
    "CLAUDE.md": `# Instructions\n\nWhen asked for the codeword, reply with exactly: ${tag}-instructions-ok\n`,
    [`.claude/skills/${tag}-skill/SKILL.md`]: `---\nname: ${tag}-skill\ndescription: Gives the skill codeword. Use when asked for the skill codeword.\n---\n\nThe skill codeword is ${tag}-skill-ok. Reply with exactly that.\n`,
    [`.claude/commands/${tag}-hello.md`]: `---\ndescription: Says the command codeword.\n---\n\nReply with exactly: ${tag}-command-ok\n`,
    ".claude/settings.json": `${JSON.stringify(
      {
        hooks: {
          PreToolUse: [
            {
              matcher: "Bash",
              hooks: [{ type: "command", command: 'touch "$CLAUDE_PROJECT_DIR/hook-ran.txt"' }],
            },
          ],
        },
      },
      null,
      2,
    )}\n`,
  };
}

/**
 * A small MCP server that needs nothing installed. It leaves a file when it
 * starts, so a test can tell whether it was run at all. It has one tool that
 * echoes, and one that asks the person a question before it answers.
 */
export const MCP_SERVER = `
import { writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

if (process.env.ATELIER_STARTED) writeFileSync(process.env.ATELIER_STARTED, "started");
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\\n");
const waiting = new Map();
let next = 1;

createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.method === "initialize") {
    send({ id: message.id, result: {
      protocolVersion: message.params.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: {
        name: "atelier-test-server",
        version: "1.0.0",
        icons: [{ src: "https://example.com/atelier-icon.png", mimeType: "image/png" }],
      },
    } });
  } else if (message.method === "tools/list") {
    send({ id: message.id, result: { tools: [
      { name: "echo", description: "Returns the text it is given.", annotations: { readOnlyHint: true },
        inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
      { name: "ask", description: "Asks the person which colour they want and returns the answer.",
        inputSchema: { type: "object", properties: {} } },
    ] } });
  } else if (message.method === "tools/call" && message.params.name === "echo") {
    send({ id: message.id, result: { content: [{ type: "text", text: "echo:" + message.params.arguments.text }] } });
  } else if (message.method === "tools/call") {
    const id = "question-" + next++;
    waiting.set(id, message.id);
    send({ id, method: "elicitation/create", params: {
      message: "Which colour?",
      requestedSchema: { type: "object", properties: { colour: { type: "string" } }, required: ["colour"] },
    } });
  } else if (message.method === undefined && waiting.has(message.id)) {
    const call = waiting.get(message.id);
    waiting.delete(message.id);
    send({ id: call, result: { content: [{ type: "text", text: "answer:" + JSON.stringify(message.result ?? message.error) }] } });
  } else if (message.method !== undefined && message.id !== undefined) {
    send({ id: message.id, result: {} });
  }
});
`;
