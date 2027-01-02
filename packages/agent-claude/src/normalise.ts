import type { AgentEvent, ToolAction } from "@atelier/protocol";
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
  deferred_tool_use: z
    .looseObject({ id: z.string(), name: z.string(), input: z.unknown() })
    .optional(),
});

/** A message that is part of the saved conversation. A session can be resumed at its id. */
const Entry = z.looseObject({
  type: z.literal("assistant"),
  uuid: z.string(),
  parent_tool_use_id: z.string().nullish(),
});

/** Messages about work that runs beside the main conversation: a subagent, or a command in the background. */
const Task = z.looseObject({
  type: z.literal("system"),
  subtype: z.enum(["task_started", "task_progress", "task_notification"]),
  task_id: z.string(),
  tool_use_id: z.string().optional(),
  description: z.string().optional(),
  subagent_type: z.string().optional(),
  is_backgrounded: z.boolean().optional(),
  last_tool_name: z.string().optional(),
  status: z.enum(["completed", "failed", "stopped"]).optional(),
  summary: z.string().optional(),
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

const ToolInput = z.looseObject({
  file_path: z.string().optional(),
  notebook_path: z.string().optional(),
  path: z.string().optional(),
  pattern: z.string().optional(),
  command: z.string().optional(),
});

type Action = z.infer<typeof ToolAction>;

function as(kind: Action["kind"], target?: string): Action {
  return target === undefined ? { kind } : { kind, target };
}

/** Says what one of Claude Code's tools does, in words every agent shares. */
function toolAction(tool: string, input: unknown): Action {
  const found = ToolInput.safeParse(input).data ?? {};
  switch (tool) {
    case "Read":
      return as("read", found.file_path);
    case "Glob":
    case "Grep":
      return as("read", found.pattern ?? found.path);
    case "Edit":
    case "Write":
      return as("change", found.file_path);
    case "NotebookEdit":
      return as("change", found.notebook_path);
    case "Bash":
      return as("command", found.command);
    default:
      return as("tool");
  }
}

/**
 * Turns Claude Code's messages into the events Atelier stores, one session at
 * a time. A message this does not know gives no events: new kinds appear with
 * new versions, and an unknown one must never stop a session.
 *
 * It remembers two things: which pieces of background work are subagents,
 * because only the message that starts one says so, and the last message of the
 * main conversation, which is the point a turn's end can be taken back to.
 */
export function normaliser(): (message: unknown) => AgentEvent[] {
  const subagents = new Set<string>();
  let marker: string | undefined;
  return (message) => {
    const entry = Entry.safeParse(message);
    if (entry.success && typeof entry.data.parent_tool_use_id !== "string") {
      marker = entry.data.uuid;
    }
    const task = Task.safeParse(message);
    if (!task.success) {
      return normalise(message).map((event) =>
        event.type === "turn.ended" && marker !== undefined ? { ...event, marker } : event,
      );
    }
    const { task_id: subagentId, subtype } = task.data;
    if (subtype === "task_started") {
      if (task.data.subagent_type === undefined) return [];
      subagents.add(subagentId);
      const { tool_use_id: toolCallId, is_backgrounded: background } = task.data;
      return [
        {
          type: "subagent.started",
          subagentId,
          description: task.data.description ?? "",
          kind: task.data.subagent_type,
          ...(toolCallId === undefined ? {} : { toolCallId }),
          ...(background === undefined ? {} : { background }),
        },
      ];
    }
    if (!subagents.has(subagentId)) return [];
    if (subtype === "task_progress") {
      const lastTool = task.data.last_tool_name;
      return [
        {
          type: "subagent.progress",
          subagentId,
          description: task.data.description ?? "",
          ...(lastTool === undefined ? {} : { lastTool }),
        },
      ];
    }
    const { summary } = task.data;
    return [
      {
        type: "subagent.ended",
        subagentId,
        outcome: task.data.status ?? "completed",
        ...(summary === undefined ? {} : { summary }),
      },
    ];
  };
}

/**
 * Turns one message into events without remembering anything, so it gives
 * nothing for subagents. Use `normaliser` for a whole session.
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
          input: block.input ?? {},
          action: toolAction(block.name, block.input),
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
    const held = result.data.deferred_tool_use;
    if (held !== undefined) {
      events.push({
        type: "action.held",
        toolCallId: held.id,
        tool: held.name,
        input: held.input ?? {},
      });
    }
    const failed = subtype !== "success" || result.data.is_error === true;
    events.push({
      type: "turn.ended",
      outcome: failed ? "failed" : held === undefined ? "completed" : "held",
      reason: result.data.stop_reason ?? subtype,
    });
    return events;
  }

  return [];
}
