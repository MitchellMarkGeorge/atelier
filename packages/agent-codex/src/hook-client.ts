/**
 * The program Codex runs as a hook. It hands the action to the adapter over a
 * socket and waits for the answer, however long a person takes. If the adapter
 * cannot be reached it ends with a failure, which Codex is told to treat as no.
 */
import { connect } from "node:net";

const [socket, event] = process.argv.slice(2);
const chunks: Buffer[] = [];
process.stdin.on("data", (chunk: Buffer) => chunks.push(chunk));
process.stdin.on("end", () => {
  if (socket === undefined || event === undefined) {
    process.exit(2);
  }
  const link = connect(socket);
  let reply = "";
  link.on("connect", () => {
    link.write(`${JSON.stringify({ event, input: Buffer.concat(chunks).toString() })}\n`);
  });
  link.on("data", (chunk: Buffer) => {
    reply += chunk.toString();
  });
  link.on("error", () => process.exit(2));
  link.on("end", () => {
    try {
      const answer: unknown = JSON.parse(reply);
      if (typeof answer !== "object" || answer === null) process.exit(2);
      if ("output" in answer && typeof answer.output === "string")
        process.stdout.write(answer.output);
      process.exit("exit" in answer && typeof answer.exit === "number" ? answer.exit : 2);
    } catch {
      process.exit(2);
    }
  });
});
