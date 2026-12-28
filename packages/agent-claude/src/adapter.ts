import { randomUUID } from "node:crypto";

import { query } from "@anthropic-ai/claude-agent-sdk";
import type {
  CanUseTool,
  HookCallback,
  Options,
  PermissionResult,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type {
  AgentAdapter,
  AgentSession,
  Capabilities,
  Decision,
  StartOptions,
} from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";
import { z } from "zod";

import { channel } from "./channel.ts";
import { agentEnvironment } from "./environment.ts";
import { normaliser } from "./normalise.ts";
import type { Program } from "./program.ts";

/**
 * What Claude Code can do by itself. `abilities.json` holds what the probes in
 * `@atelier/agent-testing` saw it do, and a test compares the two.
 */
export const CAPABILITIES: Capabilities = {
  reasoningSummaries: true,
  tokenUsage: true,
  interrupt: true,
  resume: true,
  contextRewind: true,
  fork: true,
  instructionFiles: true,
  permissionRequests: true,
  editablePermissionInput: true,
  parallelPermissionRequests: true,
  guard: true,
  planMode: true,
  questions: true,
  subagents: true,
  stopSubagent: true,
  sandboxCommands: true,
  // The sandbox covers commands and not the Read, Edit and Write tools.
  sandboxFileTools: false,
  readOnly: true,
};

/** Claude Code asks these through a permission request, but they are not requests to act. */
const PLAN_TOOL = "ExitPlanMode";
const QUESTION_TOOL = "AskUserQuestion";

const READING_TOOLS = ["Read", "Glob", "Grep"];

const PlanInput = z.looseObject({ plan: z.string() });
const QuestionInput = z.looseObject({
  questions: z
    .array(
      z.looseObject({
        question: z.string(),
        options: z.array(z.looseObject({ label: z.string() })).default([]),
      }),
    )
    .min(1),
});
const Input = z.record(z.string(), z.unknown());

export interface ClaudeAdapterOptions {
  readonly program: Program;
  readonly model?: string;
  /** Added to the environment Claude Code is started with. */
  readonly environment?: Record<string, string>;
}

/** Turns what was asked for into the Agent SDK's options. */
function sdkOptions(start: StartOptions): Partial<Options> {
  const guard = start.guard;
  const check: HookCallback = async (input) => {
    if (guard === undefined || input.hook_event_name !== "PreToolUse") return {};
    // A plan and a question wait for a person anyway. Answering here would skip that.
    if (input.tool_name === PLAN_TOOL || input.tool_name === QUESTION_TOOL) return {};
    const verdict = await guard({
      tool: input.tool_name,
      input: input.tool_input,
      ...(input.agent_id === undefined ? {} : { subagentId: input.agent_id }),
    });
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        ...(typeof verdict === "string"
          ? { permissionDecision: verdict }
          : { permissionDecision: "deny", permissionDecisionReason: verdict.deny }),
      },
    };
  };

  return {
    ...(start.permissions === "plan" ? { permissionMode: "plan" as const } : {}),
    ...(start.permissions === "skip"
      ? { permissionMode: "bypassPermissions" as const, allowDangerouslySkipPermissions: true }
      : {}),
    ...(start.resume === undefined ? {} : { resume: start.resume }),
    ...(start.fork === true ? { forkSession: true } : {}),
    ...(start.from === undefined ? {} : { resumeSessionAt: start.from.marker }),
    // By default Claude Code carries on when a hook fails. A failed check must stop the action.
    ...(guard === undefined
      ? {}
      : { hooks: { PreToolUse: [{ hooks: [check], onFailure: "block" as const }] } }),
    ...(start.closed === undefined
      ? {}
      : {
          sandbox: {
            enabled: true,
            failIfUnavailable: true,
            allowUnsandboxedCommands: false,
            // `denyWrite` is left out on purpose: it would close the folders inside it too.
            filesystem: { denyRead: [start.closed.folder], allowRead: [...start.closed.except] },
          },
        }),
    ...(start.readOnly === true
      ? {
          tools: READING_TOOLS,
          allowedTools: READING_TOOLS,
          permissionMode: "dontAsk" as const,
          // No settings of the person's or the project's, so no hooks, skills or servers of theirs.
          settingSources: [],
          strictMcpConfig: true,
          mcpServers: {},
        }
      : {}),
  };
}

/** Drives the person's own installed Claude Code. */
export function claudeAdapter(options: ClaudeAdapterOptions): AgentAdapter {
  return {
    info: () => ({
      id: "claude",
      program: "Claude Code",
      version: options.program.version,
      instructionFile: "CLAUDE.md",
    }),
    capabilities: () => CAPABILITIES,
    start: (start) => Promise.resolve(startSession(options, start)),
  };
}

function startSession(options: ClaudeAdapterOptions, start: StartOptions): AgentSession {
  const prompts = channel<SDKUserMessage>();
  const listeners: Array<(event: AgentEvent) => void> = [];
  const waiting = new Map<
    string,
    { input: Record<string, unknown>; resolve: (result: PermissionResult) => void }
  >();
  const errors: string[] = [];
  const toEvents = normaliser();
  let running = 0;
  let interrupted = false;
  let stopping = false;

  const emit = (event: AgentEvent): void => {
    for (const listener of listeners) listener(event);
  };

  const canUseTool: CanUseTool = (tool, input, details) =>
    new Promise((resolve) => {
      const requestId = randomUUID();
      const settle = (result: PermissionResult): void => {
        if (waiting.delete(requestId)) resolve(result);
      };
      waiting.set(requestId, { input, resolve: settle });
      details.signal.addEventListener("abort", () => {
        settle({ behavior: "deny", message: "The turn was stopped." });
      });

      const plan = tool === PLAN_TOOL ? PlanInput.safeParse(input) : undefined;
      if (plan?.success === true) {
        emit({ type: "plan.proposed", requestId, plan: plan.data.plan });
        return;
      }
      const asked = tool === QUESTION_TOOL ? QuestionInput.safeParse(input) : undefined;
      if (asked?.success === true) {
        emit({
          type: "question.asked",
          requestId,
          questions: asked.data.questions.map((entry) => ({
            question: entry.question,
            options: entry.options.map((option) => option.label),
          })),
        });
        return;
      }
      emit({
        type: "permission.request",
        requestId,
        toolCallId: details.toolUseID,
        tool,
        input,
        ...(details.title === undefined ? {} : { title: details.title }),
        ...(details.agentID === undefined ? {} : { subagentId: details.agentID }),
      });
    });

  const live = query({
    prompt: prompts.stream,
    options: {
      cwd: start.folder,
      pathToClaudeCodeExecutable: options.program.path,
      env: agentEnvironment(process.env, options.environment),
      ...(options.model === undefined ? {} : { model: options.model }),
      settingSources: ["user", "project", "local"],
      settingsDelivery: "initialize",
      thinking: { type: "adaptive", display: "summarized" },
      canUseTool,
      stderr: (text) => errors.push(text),
      ...sdkOptions(start),
    },
  });

  const pump = (async () => {
    let failure = "";
    try {
      for await (const message of live) {
        start.trace?.(message);
        for (const event of toEvents(message)) {
          if (event.type !== "turn.ended") {
            emit(event);
            continue;
          }
          running = Math.max(0, running - 1);
          emit(interrupted ? { ...event, outcome: "interrupted" } : event);
          interrupted = false;
        }
      }
    } catch (error) {
      failure = error instanceof Error ? error.message : "The program failed.";
    }
    // A program that stops in the middle of a turn still has to end the turn.
    if (!stopping && running > 0) {
      emit({
        type: "turn.ended",
        outcome: "failed",
        reason: `Claude Code stopped. ${failure} ${errors.join(" ")}`.trim(),
      });
    }
  })();

  const take = (requestId: string) => {
    const request = waiting.get(requestId);
    if (request === undefined) throw new Error(`No request ${requestId} is waiting.`);
    return request;
  };

  return {
    prompt(text) {
      running += 1;
      prompts.push({
        type: "user",
        message: { role: "user", content: text },
        parent_tool_use_id: null,
      });
    },
    onEvent(listener) {
      listeners.push(listener);
    },
    decide(requestId, decision: Decision) {
      const request = take(requestId);
      request.resolve(
        decision.kind === "deny"
          ? { behavior: "deny", message: decision.reason }
          : {
              behavior: "allow",
              updatedInput:
                decision.input === undefined ? request.input : Input.parse(decision.input),
            },
      );
    },
    answer(requestId, answers) {
      const request = take(requestId);
      request.resolve({ behavior: "allow", updatedInput: { ...request.input, answers } });
    },
    async interrupt() {
      interrupted = true;
      await live.interrupt();
    },
    stopSubagent: (subagentId) => live.stopTask(subagentId),
    async stop() {
      stopping = true;
      prompts.end();
      live.close();
      await pump;
    },
  };
}
