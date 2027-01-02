import type { AgentEvent } from "@atelier/protocol";
import { z } from "zod";

import { maybe } from "./maybe.ts";

/**
 * One step of a turn, as the app-server reports it. Only what the adapter
 * reads is named, and every field may be missing: the shapes change between
 * versions of Codex.
 */
export const Item = z.looseObject({
  type: z.string(),
  id: z.string(),
  text: maybe(z.string()),
  summary: maybe(z.array(z.string())),
  command: maybe(z.string()),
  cwd: maybe(z.string()),
  status: maybe(z.string()),
  aggregatedOutput: maybe(z.string()),
  exitCode: maybe(z.number()),
  changes: maybe(z.array(z.looseObject({ path: z.string(), diff: maybe(z.string()) }))),
  server: maybe(z.string()),
  tool: maybe(z.string()),
  arguments: z.unknown().optional(),
  result: z.unknown().optional(),
  error: maybe(z.looseObject({ message: maybe(z.string()) })),
  query: maybe(z.string()),
  /** Set on a message that asks the person something without waiting. */
  questions: maybe(
    z.array(z.looseObject({ title: z.string(), options: maybe(z.array(z.string())) })),
  ),
  /** On a report about a helper. */
  kind: maybe(z.string()),
  agentThreadId: maybe(z.string()),
  agentPath: maybe(z.string()),
  receiverThreadIds: maybe(z.array(z.string())),
  prompt: maybe(z.string()),
});
export type Item = z.infer<typeof Item>;

/** Atelier's names for Codex's tools, the same in events and in what a check is asked. */
export const SHELL = "shell";
export const PATCH = "apply_patch";

/** The name a hook gives a tool, as Atelier's. */
export function toolName(name: string | undefined): string {
  if (name === undefined || name === "Bash" || name === "exec_command") return SHELL;
  if (name === "Write" || name === "Edit") return PATCH;
  return name;
}

const call = (item: Item): { tool: string; input: unknown } | undefined => {
  switch (item.type) {
    case "commandExecution":
      return { tool: SHELL, input: { command: item.command ?? "", cwd: item.cwd ?? undefined } };
    case "fileChange":
      return { tool: PATCH, input: { changes: item.changes ?? [] } };
    case "mcpToolCall":
      return { tool: `mcp__${item.server ?? ""}__${item.tool ?? ""}`, input: item.arguments };
    case "webSearch":
      return { tool: "web_search", input: { query: item.query ?? "" } };
    default:
      return undefined;
  }
};

function result(item: Item): { failed: boolean; output: string } {
  switch (item.type) {
    case "commandExecution": {
      const failed = item.status !== "completed" || (item.exitCode ?? 0) !== 0;
      const output = item.aggregatedOutput ?? "";
      return { failed, output: output === "" && item.status === "declined" ? "declined" : output };
    }
    case "fileChange":
      return {
        failed: item.status !== "completed",
        output: (item.changes ?? []).map((change) => change.path).join("\n"),
      };
    case "mcpToolCall":
      return item.error?.message === undefined
        ? { failed: item.status === "failed", output: JSON.stringify(item.result ?? null) }
        : { failed: true, output: item.error.message };
    default:
      return { failed: false, output: "" };
  }
}

/**
 * Turns one of Codex's items into agent events. `parent` is the tool call that
 * started the helper the item belongs to, when it is a helper's.
 */
export function itemEvents(
  when: "started" | "completed",
  raw: unknown,
  parent?: string,
): AgentEvent[] {
  const parsed = Item.safeParse(raw);
  if (!parsed.success) return [];
  const item = parsed.data;
  const from = parent === undefined ? {} : { parentToolCallId: parent };
  const tool = call(item);
  if (tool !== undefined) {
    return when === "started"
      ? [{ type: "tool.call", toolCallId: item.id, ...tool, ...from }]
      : [{ type: "tool.result", toolCallId: item.id, ...result(item), ...from }];
  }
  if (when === "started") return [];
  if (item.type === "agentMessage") {
    // A question sent as a message is reported as a question, by the adapter.
    if (item.text === undefined || item.text === "" || (item.questions?.length ?? 0) > 0) return [];
    return [{ type: "message", messageId: item.id, text: item.text, ...from }];
  }
  if (item.type === "reasoning") {
    const summary = (item.summary ?? []).join("\n\n").trim();
    return summary === "" ? [] : [{ type: "reasoning", messageId: item.id, summary, ...from }];
  }
  return [];
}

/** The tokens one thread has used so far. */
export const TokenUsage = z.looseObject({
  tokenUsage: z.looseObject({
    total: z.looseObject({
      inputTokens: z.number(),
      outputTokens: z.number(),
      cachedInputTokens: z.number().optional(),
      cacheWriteInputTokens: z.number().optional(),
    }),
  }),
});
export type Totals = z.infer<typeof TokenUsage>["tokenUsage"]["total"];

/** What a turn used: the thread's total at its end, less the total at its start. */
const less = (now: number | undefined, then: number | undefined): number =>
  Math.max(0, (now ?? 0) - (then ?? 0));

export function usageBetween(before: Totals | undefined, after: Totals): AgentEvent {
  return {
    type: "usage",
    inputTokens: less(after.inputTokens, before?.inputTokens),
    outputTokens: less(after.outputTokens, before?.outputTokens),
    cacheReadTokens: less(after.cachedInputTokens, before?.cachedInputTokens),
    cacheWriteTokens: less(after.cacheWriteInputTokens, before?.cacheWriteInputTokens),
  };
}

const Window = z.looseObject({
  usedPercent: z.number().optional(),
  windowDurationMins: maybe(z.number()),
  resetsAt: maybe(z.number()),
});

/** Where the person stands against the limits of their plan. */
export const RateLimits = z.looseObject({
  rateLimits: z.looseObject({
    primary: maybe(Window),
    secondary: maybe(Window),
    rateLimitReachedType: maybe(z.string()),
  }),
});

export function limitEvents(raw: unknown): AgentEvent[] {
  const parsed = RateLimits.safeParse(raw);
  if (!parsed.success) return [];
  const { primary, secondary, rateLimitReachedType } = parsed.data.rateLimits;
  const status = rateLimitReachedType === undefined ? "allowed" : "rejected";
  return [primary, secondary].flatMap((window): AgentEvent[] => {
    if (window === undefined) return [];
    return [
      {
        type: "rate-limit",
        status,
        ...(window.windowDurationMins === undefined
          ? {}
          : { window: `${window.windowDurationMins} minutes` }),
        ...(window.resetsAt === undefined ? {} : { resetsAt: window.resetsAt }),
        ...(window.usedPercent === undefined ? {} : { used: window.usedPercent / 100 }),
      },
    ];
  });
}
