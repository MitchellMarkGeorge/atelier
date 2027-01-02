import { randomUUID } from "node:crypto";

import { query } from "@anthropic-ai/claude-agent-sdk";
import type {
  CanUseTool,
  ElicitationResult,
  HookCallback,
  McpServerConfig,
  Options,
  PermissionResult,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type {
  AgentAdapter,
  AgentSession,
  Capabilities,
  Decision,
  McpServer,
  StartOptions,
} from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";
import { z } from "zod";

import { KEY_VARIABLE, readAccount } from "./account.ts";
import { channel } from "./channel.ts";
import { agentEnvironment } from "./environment.ts";
import { normaliser } from "./normalise.ts";
import type { Program } from "./program.ts";
import { readSaved, savedSessions } from "./sessions.ts";

/**
 * What Claude Code can do by itself. `abilities/` holds what the probes in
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
  heldApproval: true,
  // A subagent's held action is not kept: the turn goes on without it.
  heldApprovalFromSubagent: false,
  planMode: true,
  questions: true,
  subagents: true,
  stopSubagent: true,
  skills: true,
  projectHooks: true,
  slashCommands: true,
  holdServers: true,
  serverStatus: true,
  serverLogos: true,
  serverQuestions: true,
  severalRepositories: true,
  // Only the folder it starts in gives hooks and servers.
  repositoryHooks: false,
  failedCommands: true,
  // The last command of a pipe decides, as in any shell without `pipefail`.
  pipedFailures: false,
  sandboxCommands: true,
  // The sandbox covers commands and not the Read, Edit and Write tools.
  sandboxFileTools: false,
  sandboxPerTurn: true,
  readOnly: true,
  signInStatus: true,
  accountDetails: true,
  limitEvents: true,
  apiKey: true,
  savedSessions: true,
  openElsewhere: true,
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

function mcpServers(servers: Readonly<Record<string, McpServer>>): Record<string, McpServerConfig> {
  return Object.fromEntries(
    Object.entries(servers).map(([name, server]): [string, McpServerConfig] => [
      name,
      "url" in server
        ? { type: "http", url: server.url }
        : {
            type: "stdio",
            command: server.command,
            args: [...(server.args ?? [])],
            env: { ...server.env },
          },
    ]),
  );
}

/** Claude Code's own names for how much it may do without asking. */
const MODES = { ask: "default", edits: "acceptEdits", plan: "plan" } as const;

const STATES = {
  connected: "connected",
  pending: "starting",
  failed: "failed",
  "needs-auth": "needs-sign-in",
  disabled: "off",
} as const;

/** The logos are not in the SDK's own type, so they are looked for and never relied on. */
const Logos = z.looseObject({ icons: z.array(z.looseObject({ src: z.string() })) });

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
          ? { permissionDecision: verdict === "later" ? "defer" : verdict }
          : { permissionDecision: "deny", permissionDecisionReason: verdict.deny }),
      },
    };
  };

  return {
    ...(start.permissions === undefined || start.permissions === "skip"
      ? {}
      : { permissionMode: MODES[start.permissions] }),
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
    ...(start.repositories === undefined ? {} : { additionalDirectories: [...start.repositories] }),
    // By name, so the person's own servers are left alone.
    ...(start.holdServers === undefined
      ? {}
      : { settings: { disabledMcpjsonServers: [...start.holdServers] } }),
    ...(start.servers === undefined ? {} : { mcpServers: mcpServers(start.servers) }),
    ...(start.closed === undefined
      ? {}
      : {
          sandbox: {
            enabled: true,
            failIfUnavailable: true,
            allowUnsandboxedCommands: false,
            filesystem: {
              denyRead: [start.closed.folder],
              allowRead: [...start.closed.except],
              // Commands may write in the folder the agent works in, which can be one around the
              // closed one. It is left out when a folder inside is open: it would close that too.
              ...(start.closed.except.length === 0 ? { denyWrite: [start.closed.folder] } : {}),
            },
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
    account: (key) => readAccount(options, key?.apiKey),
    saved: savedSessions,
    readSaved,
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
  const serversWaiting = new Map<string, (result: ElicitationResult) => void>();
  const servers: Record<string, McpServer> = { ...start.servers };
  const errors: string[] = [];
  const toEvents = normaliser();
  let running = 0;
  let interrupted = false;
  let stopping = false;
  /** Why the program is not there any more, once it is not. */
  let over: string | undefined;

  const emit = (event: AgentEvent): void => {
    for (const listener of listeners) listener(event);
  };

  const died = (reason: string): void => {
    running = 0;
    if (!stopping) emit({ type: "turn.ended", outcome: "failed", died: true, reason });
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
      env: agentEnvironment(process.env, {
        ...options.environment,
        ...(start.apiKey === undefined ? {} : { [KEY_VARIABLE]: start.apiKey }),
        // Reads the instruction file of each repository and not only of the folder above them.
        ...(start.repositories === undefined
          ? {}
          : { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "1" }),
      }),
      ...(options.model === undefined ? {} : { model: options.model }),
      // Without this the Agent SDK sends an empty one, and Claude works without what Claude Code tells it.
      systemPrompt: { type: "preset", preset: "claude_code" },
      settingSources: ["user", "project", "local"],
      settingsDelivery: "initialize",
      thinking: { type: "adaptive", display: "summarized" },
      canUseTool,
      onElicitation: (request, { signal }) =>
        new Promise((resolve) => {
          const requestId = randomUUID();
          serversWaiting.set(requestId, resolve);
          signal.addEventListener("abort", () => {
            if (serversWaiting.delete(requestId)) resolve({ action: "cancel" });
          });
          emit({
            type: "server.asked",
            requestId,
            server: request.serverName,
            message: request.message,
            ...(request.requestedSchema === undefined ? {} : { form: request.requestedSchema }),
          });
        }),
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
    over = `Claude Code stopped. ${failure} ${errors.join(" ")}`.trim();
    // A program that stops in the middle of a turn still has to end the turn.
    if (running > 0) died(over);
  })();

  const take = (requestId: string) => {
    const request = waiting.get(requestId);
    if (request === undefined) throw new Error(`No request ${requestId} is waiting.`);
    return request;
  };

  return {
    prompt(text) {
      // It can also stop between two turns, when nobody was told.
      const reason = over;
      if (reason !== undefined) {
        queueMicrotask(() => {
          died(reason);
        });
        return;
      }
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
    answerServer(requestId, answer) {
      const settle = serversWaiting.get(requestId);
      if (settle === undefined) throw new Error(`No question ${requestId} is waiting.`);
      serversWaiting.delete(requestId);
      settle(
        answer === undefined ? { action: "decline" } : { action: "accept", content: { ...answer } },
      );
    },
    async commands() {
      return (await live.supportedCommands()).map((command) => command.name);
    },
    async servers() {
      return (await live.mcpServerStatus()).map((server) => ({
        name: server.name,
        state: STATES[server.status],
        ...(server.error === undefined ? {} : { error: server.error }),
        tools: (server.tools ?? []).map((tool) => tool.name),
        logos: (Logos.safeParse(server.serverInfo).data?.icons ?? []).map((icon) => icon.src),
      }));
    },
    async addServer(name, server) {
      servers[name] = server;
      // Claude Code takes the whole list each time, and drops what is not in it.
      const { errors: refused } = await live.setMcpServers(mcpServers(servers));
      const reason = refused[name];
      if (reason !== undefined) throw new Error(`The server ${name} did not start: ${reason}`);
    },
    setServer: (name, on) => live.toggleMcpServer(name, on),
    async interrupt() {
      interrupted = true;
      await live.interrupt();
    },
    async setPermissions(permissions) {
      const mode = MODES[permissions];
      const now = await live.setPermissionMode(mode);
      // It answers with the mode it is in, which the person's own settings can hold elsewhere.
      if (now?.mode !== undefined && now.mode !== mode) {
        throw new Error(`The mode stayed ${now.mode}.`);
      }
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
