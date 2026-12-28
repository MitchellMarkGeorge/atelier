import type { AgentEvent } from "@atelier/protocol";
import { z } from "zod";

/**
 * Claude Code's messages, as far as this package reads them. Every field that
 * is not needed to tell one message from another is optional, because the
 * messages change between versions and many are not documented.
 */
const ContentBlock = z.looseObject({
  type: z.string(),
  text: z.string().optional(),
  thinking: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  input: z.unknown().optional(),
  tool_use_id: z.string().optional(),
  content: z.unknown().optional(),
  is_error: z.boolean().optional(),
});

const Usage = z.looseObject({
  input_tokens: z.number().optional(),
  output_tokens: z.number().optional(),
  cache_read_input_tokens: z.number().optional(),
  cache_creation_input_tokens: z.number().optional(),
});

const Init = z.looseObject({
  type: z.literal("system"),
  subtype: z.literal("init"),
  session_id: z.string(),
  cwd: z.string(),
  model: z.string().optional(),
  claude_code_version: z.string().optional(),
  permissionMode: z.string().optional(),
});

const Assistant = z.looseObject({
  type: z.literal("assistant"),
  parent_tool_use_id: z.string().nullish(),
  message: z.looseObject({
    id: z.string(),
    content: z.array(ContentBlock),
  }),
});

const User = z.looseObject({
  type: z.literal("user"),
  parent_tool_use_id: z.string().nullish(),
  message: z.looseObject({
    content: z.union([z.string(), z.array(ContentBlock)]),
  }),
});

const RateLimitEvent = z.looseObject({
  type: z.literal("rate_limit_event"),
  rate_limit_info: z.looseObject({
    status: z.string(),
    rateLimitType: z.string().optional(),
    resetsAt: z.number().optional(),
    utilization: z.number().optional(),
    unifiedWindows: z
      .record(z.string(), z.looseObject({ utilization: z.number().optional() }))
      .optional(),
  }),
});

const Result = z.looseObject({
  type: z.literal("result"),
  subtype: z.string(),
  is_error: z.boolean().optional(),
  stop_reason: z.string().nullish(),
  total_cost_usd: z.number().optional(),
  usage: Usage.optional(),
});

/** The text of a tool result, which is either a string or a list of blocks. */
function resultText(content: unknown): string {
  if (typeof content === "string") return content;
  const blocks = z.array(ContentBlock).safeParse(content);
  if (!blocks.success) return "";
  return blocks.data
    .map((block) => block.text ?? "")
    .filter((text) => text !== "")
    .join("\n");
}

function parent(id: string | null | undefined): { parentToolCallId?: string } {
  return typeof id === "string" ? { parentToolCallId: id } : {};
}

/**
 * Turns one of Claude Code's messages into the events Atelier stores. A message
 * this does not know gives no events: new kinds appear with new versions, and
 * an unknown one must never stop a session.
 */
export function normalise(message: unknown): AgentEvent[] {
  const init = Init.safeParse(message);
  if (init.success) {
    const { model, claude_code_version: programVersion, permissionMode } = init.data;
    return [
      {
        type: "session.started",
        agentSessionId: init.data.session_id,
        folder: init.data.cwd,
        ...(model === undefined ? {} : { model }),
        ...(programVersion === undefined ? {} : { programVersion }),
        ...(permissionMode === undefined ? {} : { permissionMode }),
      },
    ];
  }

  const assistant = Assistant.safeParse(message);
  if (assistant.success) {
    const { id, content } = assistant.data.message;
    const from = parent(assistant.data.parent_tool_use_id);
    const events: AgentEvent[] = [];
    for (const block of content) {
      if (block.type === "thinking" && block.thinking !== undefined && block.thinking !== "") {
        events.push({ type: "reasoning", messageId: id, summary: block.thinking, ...from });
      } else if (block.type === "text" && block.text !== undefined) {
        events.push({ type: "message", messageId: id, text: block.text, ...from });
      } else if (block.type === "tool_use" && block.id !== undefined && block.name !== undefined) {
        events.push({
          type: "tool.call",
          toolCallId: block.id,
          tool: block.name,
          input: block.input,
          ...from,
        });
      }
    }
    return events;
  }

  const user = User.safeParse(message);
  if (user.success) {
    const { content } = user.data.message;
    if (typeof content === "string") return [];
    const from = parent(user.data.parent_tool_use_id);
    const events: AgentEvent[] = [];
    for (const block of content) {
      if (block.type === "tool_result" && block.tool_use_id !== undefined) {
        events.push({
          type: "tool.result",
          toolCallId: block.tool_use_id,
          failed: block.is_error === true,
          output: resultText(block.content),
          ...from,
        });
      }
    }
    return events;
  }

  const limit = RateLimitEvent.safeParse(message);
  if (limit.success) {
    const info = limit.data.rate_limit_info;
    const window = info.rateLimitType;
    const used =
      info.utilization ??
      (window === undefined ? undefined : info.unifiedWindows?.[window]?.utilization);
    return [
      {
        type: "rate-limit",
        status: info.status,
        ...(window === undefined ? {} : { window }),
        ...(info.resetsAt === undefined ? {} : { resetsAt: info.resetsAt }),
        ...(used === undefined ? {} : { used }),
      },
    ];
  }

  const result = Result.safeParse(message);
  if (result.success) {
    const { usage, subtype } = result.data;
    const events: AgentEvent[] = [];
    if (usage !== undefined) {
      const { cache_read_input_tokens: read, cache_creation_input_tokens: written } = usage;
      const costUsd = result.data.total_cost_usd;
      events.push({
        type: "usage",
        inputTokens: usage.input_tokens ?? 0,
        outputTokens: usage.output_tokens ?? 0,
        ...(read === undefined ? {} : { cacheReadTokens: read }),
        ...(written === undefined ? {} : { cacheWriteTokens: written }),
        ...(costUsd === undefined ? {} : { costUsd }),
      });
    }
    const failed = subtype !== "success" || result.data.is_error === true;
    events.push({
      type: "turn.ended",
      outcome: failed ? "failed" : "completed",
      reason: result.data.stop_reason ?? subtype,
    });
    return events;
  }

  return [];
}
