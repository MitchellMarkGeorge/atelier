import { z } from "zod";

/**
 * What an agent adapter reports while it works. These are the first shapes:
 * the runner adds the author, the session, the turn and the sequence number
 * before an event is stored, so none of those are here.
 *
 * Nothing in these shapes belongs to one agent. An adapter turns its agent's
 * own messages into them, and the rest of Atelier reads only these.
 */

/** The agent started, or picked up, a conversation of its own. */
export const SessionStarted = z.object({
  type: z.literal("session.started"),
  /** The agent's own id for the conversation, used to resume it. */
  agentSessionId: z.string().min(1),
  /** The folder the agent is working in. */
  folder: z.string().min(1),
  model: z.string().optional(),
  /** The version of the agent's program, as it reports it. */
  programVersion: z.string().optional(),
  permissionMode: z.string().optional(),
});

/** Text the agent wrote for the person. */
export const Message = z.object({
  type: z.literal("message"),
  /** The agent's id for the reply this text is part of. */
  messageId: z.string().min(1),
  text: z.string(),
  /** Set when a subagent wrote it: the tool call that started the subagent. */
  parentToolCallId: z.string().optional(),
});

/** A summary of the agent's reasoning. Agents give summaries, not the reasoning itself. */
export const Reasoning = z.object({
  type: z.literal("reasoning"),
  messageId: z.string().min(1),
  summary: z.string(),
  parentToolCallId: z.string().optional(),
});

/**
 * What a tool call does, in words that are the same for every agent. Tools
 * have a different name and input in each, so a screen draws a step from this.
 */
export const ToolAction = z.object({
  /** `tool` is anything else, such as a tool of an MCP server. */
  kind: z.enum(["read", "change", "command", "tool"]),
  /** What it acts on: a path, a command, a pattern. */
  target: z.string().optional(),
});

/** The agent asked to use a tool. */
export const ToolCall = z.object({
  type: z.literal("tool.call"),
  toolCallId: z.string().min(1),
  /** The agent's own name for the tool. */
  tool: z.string().min(1),
  /** As the agent wrote it. Only the adapter knows its shape. */
  input: z.unknown(),
  action: ToolAction.optional(),
  parentToolCallId: z.string().optional(),
});

/** What a tool call came back with. */
export const ToolResult = z.object({
  type: z.literal("tool.result"),
  toolCallId: z.string().min(1),
  failed: z.boolean(),
  /** The text the agent was given. Large output is cut by the runner, not here. */
  output: z.string(),
  parentToolCallId: z.string().optional(),
});

/**
 * More output from a command that is still running. It is shown to whoever has
 * the step open and is never saved: `tool.result` has what is kept.
 */
export const ToolOutput = z.object({
  type: z.literal("tool.output"),
  toolCallId: z.string().min(1),
  text: z.string(),
});

/** The agent is waiting for someone to allow or refuse a tool call. */
export const PermissionRequest = z.object({
  type: z.literal("permission.request"),
  /** Made by the adapter. The answer names it. */
  requestId: z.string().min(1),
  toolCallId: z.string().optional(),
  tool: z.string().min(1),
  input: z.unknown(),
  /** A sentence from the agent saying what it wants to do, when it gives one. */
  title: z.string().optional(),
  /** Set when a subagent is asking. */
  subagentId: z.string().optional(),
});

/** The agent has a plan and waits for someone to approve it. */
export const PlanProposed = z.object({
  type: z.literal("plan.proposed"),
  requestId: z.string().min(1),
  plan: z.string(),
});

/** The agent asks the person something and waits for the answer. */
export const QuestionAsked = z.object({
  type: z.literal("question.asked"),
  requestId: z.string().min(1),
  questions: z.array(z.object({ question: z.string(), options: z.array(z.string()) })).min(1),
});

/** An MCP server asks the person something and waits for the answer. */
export const ServerAsked = z.object({
  type: z.literal("server.asked"),
  requestId: z.string().min(1),
  server: z.string().min(1),
  message: z.string(),
  /** The answer it wants, as a JSON Schema from the server. Untrusted. */
  form: z.unknown().optional(),
});

/** An action was saved and not run. The turn ends, and nothing has to stay running. */
export const ActionHeld = z.object({
  type: z.literal("action.held"),
  toolCallId: z.string().min(1),
  tool: z.string().min(1),
  input: z.unknown(),
});

/** The agent started a helper of its own. */
export const SubagentStarted = z.object({
  type: z.literal("subagent.started"),
  /** The agent's id for the helper. A permission request from it carries the same id. */
  subagentId: z.string().min(1),
  /** The tool call that started it. Events from inside the helper name this call as their parent. */
  toolCallId: z.string().optional(),
  /** What it was asked to do, in a few words. */
  description: z.string(),
  /** The kind of helper, as the agent names it. */
  kind: z.string().optional(),
  /** True when the turn does not wait for it. */
  background: z.boolean().optional(),
});

/** A helper is still working. Shown as it happens and never saved. */
export const SubagentProgress = z.object({
  type: z.literal("subagent.progress"),
  subagentId: z.string().min(1),
  /** What it is doing now. */
  description: z.string(),
  /** The tool it used last. */
  lastTool: z.string().optional(),
});

/** A helper finished, failed or was stopped. */
export const SubagentEnded = z.object({
  type: z.literal("subagent.ended"),
  subagentId: z.string().min(1),
  outcome: z.enum(["completed", "failed", "stopped"]),
  /** What it reported back, in short. */
  summary: z.string().optional(),
});

/** Tokens used, reported by the agent. The runner never works these out. */
export const Usage = z.object({
  type: z.literal("usage"),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative().optional(),
  cacheWriteTokens: z.number().int().nonnegative().optional(),
  /** What the agent says the turn cost, in US dollars. */
  costUsd: z.number().nonnegative().optional(),
});

/**
 * Where the person stands against a limit of their plan. It is about them and
 * not about the session, so it is never saved with one.
 */
export const RateLimit = z.object({
  type: z.literal("rate-limit"),
  /** `allowed`, `warning` or `rejected`, as the agent reports it. */
  status: z.string().min(1),
  /** Which limit this is, such as a five-hour or a weekly one. */
  window: z.string().optional(),
  /** Seconds since 1970 at which the limit resets. */
  resetsAt: z.number().optional(),
  /** How much is used, from 0 to 1. */
  used: z.number().optional(),
});

/** The turn is over. `held` means an action waits for an answer. */
export const TurnEnded = z.object({
  type: z.literal("turn.ended"),
  outcome: z.enum(["completed", "failed", "interrupted", "held"]),
  /** The agent's own word for why it stopped. */
  reason: z.string().optional(),
  /** The agent's id for this point in the conversation, for going back to it. */
  marker: z.string().optional(),
  /** The agent's program died in the middle of the turn. The turn can be carried on in a new one. */
  died: z.boolean().optional(),
});

export const AgentEvent = z.discriminatedUnion("type", [
  SessionStarted,
  Message,
  Reasoning,
  ToolCall,
  ToolResult,
  ToolOutput,
  PermissionRequest,
  PlanProposed,
  QuestionAsked,
  ServerAsked,
  ActionHeld,
  SubagentStarted,
  SubagentProgress,
  SubagentEnded,
  Usage,
  RateLimit,
  TurnEnded,
]);

export type AgentEvent = z.infer<typeof AgentEvent>;
export type PermissionRequest = z.infer<typeof PermissionRequest>;
