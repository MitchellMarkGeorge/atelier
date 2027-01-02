import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { z } from "zod";

/**
 * A stand-in for the model, so the real Codex can be driven in tests without
 * an account and without spending anything. Codex is pointed at it as a model
 * provider. Everything Codex does by itself stays real: approvals, hooks, the
 * sandbox, saved conversations and helpers. Only the model's choices are
 * scripted.
 */

/** One thing the model does in a reply. */
export type Step =
  | { readonly text: string }
  | { readonly reasoning: string }
  /** Runs these commands side by side. */
  | { readonly shell: readonly string[] }
  /** Changes files with Codex's patch tool. */
  | { readonly patch: string }
  | { readonly call: string; readonly namespace: string; readonly args: unknown };

export interface Asked {
  /** The newest prompt: the person's, or the one a helper was given. */
  readonly prompt: string;
  /** How many replies this prompt has had already. */
  readonly round: number;
  /** What the tools called since the prompt gave back. */
  readonly outputs: readonly string[];
  /** Every earlier prompt of the conversation, oldest first. */
  readonly history: readonly string[];
  /** Everything the model was sent, as text: instructions, files and all. */
  readonly everything: string;
}

/** Decides what the model says next. */
export type Brain = (asked: Asked) => readonly Step[];

export interface StandIn {
  /** The variables that make Codex use this model and a home folder of its own. */
  readonly environment: Record<string, string>;
  readonly home: string;
  close(): Promise<void>;
}

/** Every piece of text inside a value, in order. */
function texts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => texts(entry));
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, entry]) =>
      key === "id" || key === "type" || key === "role" ? [] : texts(entry),
    );
  }
  return [];
}

const Entry = z.looseObject({
  type: z.string().optional(),
  role: z.string().optional(),
  id: z.string().optional(),
});
type Entry = z.infer<typeof Entry>;

/** What Codex sends the model. */
const Sent = z.looseObject({ input: z.array(Entry).optional() });

/** A prompt is what a person typed, or what a helper was sent. Codex adds context of its own in the same place. */
function isPrompt(item: Entry, text: string): boolean {
  if (item.type === "agent_message") return true;
  return item.type === "message" && item.role === "user" && !text.startsWith("<");
}

/** Codex's newer models call tools from a small script. These write that script. */
const script = {
  shell: (commands: readonly string[]) =>
    // Both waits are long, so a slow command is waited for and not left running behind the reply.
    `// @exec: {"yield_time_ms": 120000}\nconst results = await Promise.all(${JSON.stringify(commands)}.map((cmd) => tools.exec_command({ cmd, yield_time_ms: 120000 }).then((result) => result, (error) => "ERROR " + error)));\ntext(JSON.stringify(results));`,
  patch: (patch: string) =>
    `const result = await tools.apply_patch(${JSON.stringify(patch)}).then((done) => done, (error) => "ERROR " + error);\ntext(JSON.stringify(result));`,
};

const USAGE = {
  input_tokens: 100,
  input_tokens_details: { cached_tokens: 40 },
  output_tokens: 7,
  output_tokens_details: { reasoning_tokens: 2 },
  total_tokens: 107,
};

export async function standIn(brain: Brain): Promise<StandIn> {
  const rounds = new Map<string, number>();
  let replies = 0;
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => {
      body += chunk.toString();
    });
    request.on("end", () => {
      if (request.url?.includes("/responses") !== true) {
        response.writeHead(404).end("{}");
        return;
      }
      const input = Sent.parse(JSON.parse(body)).input ?? [];
      const prompts = input.flatMap((item, index) => {
        const text = texts(item).join("\n");
        return isPrompt(item, text) ? [{ index, text, key: item.id ?? text }] : [];
      });
      const last = prompts.at(-1);
      const key = last?.key ?? "";
      const round = rounds.get(key) ?? 0;
      rounds.set(key, round + 1);
      const steps = brain({
        prompt: last?.text ?? "",
        round,
        outputs: input
          .slice((last?.index ?? -1) + 1)
          .filter((item) => item.type?.endsWith("_output") === true)
          .map((item) => texts(item).join("\n")),
        history: prompts.slice(0, -1).map((prompt) => prompt.text),
        everything: texts(input).join("\n"),
      });

      replies += 1;
      const id = `resp_${replies}`;
      response.writeHead(200, { "content-type": "text/event-stream" });
      const send = (event: { type: string } & Record<string, unknown>): void => {
        response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      };
      const done = (item: Record<string, unknown>): void =>
        send({ type: "response.output_item.done", item });
      send({ type: "response.created", response: { id } });
      steps.forEach((step, index) => {
        const call = `call_${replies}_${index}`;
        if ("text" in step) {
          done({
            type: "message",
            role: "assistant",
            id: `msg_${replies}_${index}`,
            content: [{ type: "output_text", text: step.text }],
          });
        } else if ("reasoning" in step) {
          done({
            type: "reasoning",
            id: `rs_${replies}_${index}`,
            summary: [{ type: "summary_text", text: step.reasoning }],
            content: null,
            encrypted_content: null,
          });
        } else if ("shell" in step) {
          done({
            type: "custom_tool_call",
            call_id: call,
            name: "exec",
            input: script.shell(step.shell),
          });
        } else if ("patch" in step) {
          done({
            type: "custom_tool_call",
            call_id: call,
            name: "exec",
            input: script.patch(step.patch),
          });
        } else {
          done({
            type: "function_call",
            call_id: call,
            name: step.call,
            namespace: step.namespace,
            arguments: JSON.stringify(step.args),
          });
        }
      });
      send({ type: "response.completed", response: { id, usage: USAGE } });
      response.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;

  const home = await mkdtemp(join(tmpdir(), "atelier-codex-home-"));
  await writeFile(
    join(home, "config.toml"),
    [
      'model = "gpt-6.2-sol"',
      'model_provider = "stand-in"',
      "[model_providers.stand-in]",
      'name = "stand-in"',
      `base_url = "http://127.0.0.1:${port}/v1"`,
      'wire_api = "responses"',
      "",
    ].join("\n"),
  );

  return {
    home,
    environment: {
      CODEX_HOME: home,
      NO_PROXY: "127.0.0.1,localhost",
      no_proxy: "127.0.0.1,localhost",
    },
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(home, { recursive: true, force: true });
    },
  };
}
