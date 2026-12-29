import { join } from "node:path";

/**
 * A small MCP server that needs nothing installed. It leaves a file when it
 * starts, so a test can tell whether it was run at all. It has one tool that
 * echoes, and one that asks the person a question before it answers.
 */
const PROGRAM = `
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

export const STARTED = "server-started.txt";

/** The server for a project in `folder`: its files, and how to start it. */
export function testServer(folder: string) {
  const file = "atelier-test-server.mjs";
  return {
    files: { [file]: PROGRAM },
    config: {
      command: process.execPath,
      args: [join(folder, file)],
      env: { ATELIER_STARTED: join(folder, STARTED) },
    },
  };
}
