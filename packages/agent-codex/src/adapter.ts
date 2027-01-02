import { randomUUID } from "node:crypto";

import { Unsupported } from "@atelier/agent-core";
import type {
  AgentAdapter,
  AgentSession,
  Capabilities,
  Decision,
  StartOptions,
} from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";

import { readAccount } from "./account.ts";
import { connect } from "./connection.ts";
import type { Connection } from "./connection.ts";
import { agentEnvironment } from "./environment.ts";
import { hookServer } from "./hooks.ts";
import type { HookAnswer, HookEvent, HookInput } from "./hooks.ts";
import {
  Item,
  PATCH,
  SHELL,
  TokenUsage,
  itemEvents,
  limitEvents,
  toolName,
  usageBetween,
} from "./normalise.ts";
import type { Totals } from "./normalise.ts";
import type { Program } from "./program.ts";
import { listSaved, readSaved } from "./saved.ts";
import {
  About,
  ApprovalAsked,
  Failure,
  Opened,
  Page,
  QuestionsAsked,
  Started,
  Terminal,
  Turn,
} from "./wire.ts";

/**
 * What Codex can do through this adapter. The probes in
 * `@atelier/agent-testing` try each one. A "no" here is either something
 * Codex cannot do, or something the adapter does not do yet: the README says
 * which.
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
  // No answer to Codex carries a changed command.
  editablePermissionInput: false,
  parallelPermissionRequests: true,
  guard: true,
  heldApproval: false,
  heldApprovalFromSubagent: false,
  planMode: true,
  questions: true,
  subagents: true,
  stopSubagent: true,
  skills: false,
  projectHooks: false,
  slashCommands: false,
  holdServers: false,
  serverStatus: false,
  serverLogos: false,
  serverQuestions: false,
  severalRepositories: false,
  repositoryHooks: false,
  failedCommands: true,
  pipedFailures: false,
  sandboxCommands: true,
  sandboxFileTools: true,
  sandboxPerTurn: true,
  readOnly: true,
  signInStatus: true,
  accountDetails: true,
  limitEvents: true,
  apiKey: false,
  savedSessions: true,
  openElsewhere: false,
};

export interface CodexAdapterOptions {
  readonly program: Program;
  readonly model?: string;
  /** Added to the environment Codex is started with. */
  readonly environment?: Record<string, string>;
}

/** How the app names itself to Codex. */
export const CLIENT = { name: "atelier", title: "Atelier", version: "0.0.0" };

/**
 * The parts of Codex's interface that it marks experimental and that this
 * adapter uses. Nothing else is. Each is sent only by a session that needs it,
 * so a session that never plans sends none of them.
 *
 * - `collaborationMode` on a turn: plan mode, and with it questions that wait.
 * - `thread/backgroundTerminals/*`: ending the commands an interrupt leaves running.
 */
const EXPERIMENTAL = { experimentalApi: true };

/** The profile a closed session gives Codex. */
const PROFILE = "atelier";

const IMPLEMENT = "The plan is approved. Carry it out now.";
const STOPPED = "The turn was stopped.";
const PLANNING =
  "Nothing may be changed or run until the plan is approved. Read what you need, then present the plan.";

/** Settings that leave a read-only session nothing to connect with. */
const NOTHING_TO_REACH = {
  web_search: "disabled",
  features: { plugins: false, apps: false },
};

type Mode = NonNullable<StartOptions["permissions"]>;

function sandboxPolicy(mode: Mode, readOnly: boolean): Record<string, unknown> {
  if (readOnly) return { type: "readOnly", networkAccess: false };
  if (mode === "skip") return { type: "dangerFullAccess" };
  return {
    type: "workspaceWrite",
    writableRoots: [],
    networkAccess: false,
    excludeTmpdirEnvVar: false,
    excludeSlashTmp: false,
  };
}

/** A permission profile that keeps Codex out of a folder, for commands and for its file tool alike. */
function profile(closed: NonNullable<StartOptions["closed"]>, folder: string) {
  return {
    filesystem: {
      ":root": "read",
      [closed.folder]: "none",
      ...Object.fromEntries(closed.except.map((inside) => [inside, "write"])),
      [folder]: "write",
    },
    network: { enabled: false },
  };
}

/** What a thread is opened with, whether it is new, resumed or a copy. */
function threadSettings(options: CodexAdapterOptions, start: StartOptions) {
  const mode = start.permissions ?? "ask";
  const readOnly = start.readOnly === true;
  const approvalPolicy = readOnly || mode === "skip" ? "never" : "untrusted";
  const config: Record<string, unknown> = {
    // The hooks are the adapter's own, given when the program starts. This lets
    // them run without a record of trust in the person's Codex settings.
    bypass_hook_trust: true,
    ...(readOnly ? NOTHING_TO_REACH : {}),
  };
  const common = {
    cwd: start.folder,
    approvalPolicy,
    ...(options.model === undefined ? {} : { model: options.model }),
  };
  if (start.closed !== undefined && !readOnly) {
    config["permissions"] = { [PROFILE]: profile(start.closed, start.folder) };
    config["default_permissions"] = PROFILE;
    return { ...common, config };
  }
  const sandbox = readOnly
    ? "read-only"
    : mode === "skip"
      ? "danger-full-access"
      : "workspace-write";
  return { ...common, sandbox, config };
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

function deferred<T>(): Deferred<T> {
  const settle: { resolve?: (value: T) => void } = {};
  const promise = new Promise<T>((resolve) => {
    settle.resolve = resolve;
  });
  return { promise, resolve: (value) => settle.resolve?.(value) };
}

interface Finished {
  readonly status: string;
  readonly id?: string;
  readonly error?: string;
}

/** What is waiting for the person. */
type Waiting =
  | { readonly kind: "permission"; resolve(decision: Decision): void }
  | { readonly kind: "plan"; resolve(decision: Decision | "stopped"): void }
  | {
      readonly kind: "question";
      readonly questions: ReadonlyArray<{ id: string; question: string }>;
      resolve(answers: Readonly<Record<string, string>> | "stopped"): void;
    }
  | { readonly kind: "later"; resolve(answer: { text: string } | "stopped"): void };

interface Helper {
  /** The tool call that started it. Events from inside it name this call as their parent. */
  toolCallId?: string;
  turnId?: string;
  started: boolean;
  ended: boolean;
}

/** Drives the person's own installed Codex, through its app-server. */
export function codexAdapter(options: CodexAdapterOptions): AgentAdapter {
  return {
    info: () => ({
      id: "codex",
      program: "Codex",
      version: options.program.version,
      instructionFile: "AGENTS.md",
    }),
    capabilities: () => CAPABILITIES,
    account(asked) {
      if (asked?.apiKey !== undefined) throw new Unsupported("apiKey");
      return readAccount(options);
    },
    saved: (folder) => listSaved(options, folder),
    readSaved: (session) => readSaved(options, session),
    start: (start) => startSession(options, start),
  };
}

async function startSession(
  options: CodexAdapterOptions,
  start: StartOptions,
): Promise<AgentSession> {
  if (start.apiKey !== undefined) throw new Unsupported("apiKey");
  if (start.servers !== undefined) throw new Unsupported("serverStatus");
  if (start.holdServers !== undefined) throw new Unsupported("holdServers");
  if (start.repositories !== undefined) throw new Unsupported("severalRepositories");

  const listeners: Array<(event: AgentEvent) => void> = [];
  const waiting = new Map<string, Waiting>();
  const helpers = new Map<string, Helper>();
  /** Actions the check or the person has already allowed, so Codex's own request is not asked a second time. */
  const allowed = new Set<string>();
  const later: string[] = [];
  const mode = start.permissions ?? "ask";
  let planning = mode === "plan";
  let threadId = "";
  let model = options.model;
  let announced = false;
  let stopping = false;
  let over = "";
  let totals: Totals | undefined;
  let failure = "";
  let plan: string | undefined;
  let current:
    | { id: Deferred<string | undefined>; done: Deferred<Finished>; stop: boolean }
    | undefined;
  let tail: Promise<void> = Promise.resolve();

  const emit = (event: AgentEvent): void => {
    for (const listener of listeners) listener(event);
  };

  const helper = (id: string): Helper => {
    const known = helpers.get(id);
    if (known !== undefined) return known;
    const made: Helper = { started: false, ended: false };
    helpers.set(id, made);
    return made;
  };

  const helperStarted = (id: string, toolCallId: string, description: string): void => {
    const entry = helper(id);
    entry.toolCallId ??= toolCallId;
    if (entry.started) return;
    entry.started = true;
    emit({ type: "subagent.started", subagentId: id, toolCallId, description });
  };

  const helperEnded = (id: string, outcome: "completed" | "failed" | "stopped"): void => {
    const entry = helper(id);
    if (entry.ended || !entry.started) return;
    entry.ended = true;
    emit({ type: "subagent.ended", subagentId: id, outcome });
  };

  /** Asks the person to allow an action, and waits for the answer. */
  const ask = (request: {
    tool: string;
    input: unknown;
    toolCallId?: string;
    subagentId?: string;
    title?: string;
  }): Promise<Decision> =>
    new Promise((resolve) => {
      const requestId = randomUUID();
      waiting.set(requestId, { kind: "permission", resolve });
      emit({
        type: "permission.request",
        requestId,
        tool: request.tool,
        input: request.input,
        ...(request.toolCallId === undefined ? {} : { toolCallId: request.toolCallId }),
        ...(request.subagentId === undefined ? {} : { subagentId: request.subagentId }),
        ...(request.title === undefined ? {} : { title: request.title }),
      });
    });

  const hook = async (event: HookEvent, input: HookInput): Promise<HookAnswer> => {
    const toolCallId = input.tool_use_id;
    const action = {
      tool: toolName(input.tool_name),
      input: input.tool_input,
      ...(input.agent_id === undefined ? {} : { subagentId: input.agent_id }),
    };
    const request = { ...action, ...(toolCallId === undefined ? {} : { toolCallId }) };
    // Codex names a tool call to the first hook and not to the second, so the two are matched by what is run.
    const same = `${input.agent_id ?? ""} ${JSON.stringify(input.tool_input)}`;
    const answer = (decision: Decision): HookAnswer => {
      if (decision.kind === "deny") return { deny: decision.reason };
      if (event === "PreToolUse") allowed.add(same);
      return "allow";
    };
    if (event === "PreToolUse") {
      // While a plan is being made, Codex's file tool is refused outright.
      if (planning && action.tool === PATCH) return { deny: PLANNING };
      // Without a check there is nothing to ask before Codex's own rules.
      if (start.guard === undefined) return "allow";
      const verdict = await start.guard(action);
      if (verdict === "allow") return answer({ kind: "allow" });
      if (verdict === "ask") return answer(await ask(request));
      if (verdict === "later") return { deny: "This agent cannot hold an action for later." };
      return { deny: verdict.deny };
    }
    // Codex is about to ask for approval. Answering from here lets a refusal carry its reason.
    if (planning) return { deny: PLANNING };
    if (allowed.delete(same)) return "allow";
    return answer(await ask(request));
  };

  const hooks = await hookServer(
    start.guard === undefined && mode !== "plan"
      ? ["PermissionRequest"]
      : ["PreToolUse", "PermissionRequest"],
    hook,
  );

  /** Ends everything that waits for a person, as a stop would. */
  const release = (): void => {
    for (const [requestId, entry] of waiting) {
      waiting.delete(requestId);
      if (entry.kind === "permission") entry.resolve({ kind: "deny", reason: STOPPED });
      else entry.resolve("stopped");
    }
  };

  const onItem = (when: "started" | "completed", about: ReturnType<typeof About.parse>): void => {
    const from = about.threadId ?? threadId;
    const parsed = Item.safeParse(about.item);
    if (from !== threadId) {
      // A helper's own thread. Codex never announces one, so it is met here first.
      const entry = helper(from);
      for (const event of itemEvents(when, about.item, entry.toolCallId ?? from)) emit(event);
      return;
    }
    if (parsed.success && when === "completed") {
      const item = parsed.data;
      if (item.type === "subAgentActivity" && item.agentThreadId !== undefined) {
        if (item.kind === "started")
          helperStarted(item.agentThreadId, item.id, item.agentPath ?? "");
        if (item.kind === "completed") helperEnded(item.agentThreadId, "completed");
        if (item.kind === "interrupted") helperEnded(item.agentThreadId, "stopped");
        return;
      }
      if (item.type === "collabAgentToolCall" && item.tool === "spawnAgent") {
        // How older versions of Codex report a helper.
        for (const id of item.receiverThreadIds ?? [])
          helperStarted(id, item.id, item.prompt ?? "");
        return;
      }
      if (item.type === "plan" && item.text !== undefined) plan = item.text;
      if (item.type === "agentMessage" && (item.questions?.length ?? 0) > 0) {
        // A question that does not wait. The answer goes back as the next prompt.
        const questions = item.questions ?? [];
        const requestId = randomUUID();
        waiting.set(requestId, {
          kind: "later",
          resolve(answer) {
            if (answer !== "stopped") later.push(answer.text);
            wake.resolve();
          },
        });
        asked.push(requestId);
        emit({
          type: "question.asked",
          requestId,
          questions: questions.map((entry) => ({
            question: entry.title,
            options: entry.options ?? [],
          })),
        });
        return;
      }
    }
    for (const event of itemEvents(when, about.item)) emit(event);
  };

  /** Questions sent as messages that nobody has answered yet, and what wakes a turn waiting on them. */
  const asked: string[] = [];
  let wake = deferred<void>();

  const connection: Connection = connect(
    {
      program: options.program.path,
      args: ["-c", hooks.setting],
      environment: agentEnvironment(process.env, options.environment),
      folder: start.folder,
      ...(start.trace === undefined ? {} : { trace: start.trace }),
    },
    {
      notification(method, params) {
        const about = About.safeParse(params);
        if (!about.success) return;
        const from = about.data.threadId ?? threadId;
        switch (method) {
          case "item/started":
            onItem("started", about.data);
            break;
          case "item/completed":
            onItem("completed", about.data);
            break;
          case "turn/started":
            if (from !== threadId && about.data.turn !== undefined)
              helper(from).turnId = about.data.turn.id;
            break;
          case "turn/completed": {
            const turn = about.data.turn;
            if (turn === undefined) break;
            if (from !== threadId) {
              // A helper's turn. Its end must never be taken for the conversation's own.
              if (turn.status === "interrupted") helperEnded(from, "stopped");
              if (turn.status === "failed") helperEnded(from, "failed");
              break;
            }
            current?.done.resolve({
              status: turn.status ?? "completed",
              id: turn.id,
              ...(turn.error?.message === undefined ? {} : { error: turn.error.message }),
            });
            break;
          }
          case "thread/tokenUsage/updated": {
            const usage = TokenUsage.safeParse(params);
            if (usage.success && from === threadId) totals = usage.data.tokenUsage.total;
            break;
          }
          case "account/rateLimits/updated":
            for (const event of limitEvents(params)) emit(event);
            break;
          case "error": {
            const failed = Failure.safeParse(params);
            if (failed.success && failed.data.willRetry !== true)
              failure = failed.data.error?.message ?? failure;
            break;
          }
          default:
        }
      },
      request(id, method, params) {
        void (async () => {
          if (
            method === "item/commandExecution/requestApproval" ||
            method === "item/fileChange/requestApproval"
          ) {
            const approval = ApprovalAsked.parse(params);
            const command = method.includes("commandExecution");
            const decision = await ask({
              tool: command ? SHELL : PATCH,
              input: command ? { command: approval.command ?? "" } : {},
              ...(approval.itemId === undefined ? {} : { toolCallId: approval.itemId }),
              ...(approval.threadId === undefined || approval.threadId === threadId
                ? {}
                : { subagentId: approval.threadId }),
              ...(approval.reason === undefined ? {} : { title: approval.reason }),
            });
            connection.respond(id, { decision: decision.kind === "allow" ? "accept" : "decline" });
            return;
          }
          if (method === "item/tool/requestUserInput") {
            const { questions } = QuestionsAsked.parse(params);
            const requestId = randomUUID();
            const answers = await new Promise<Readonly<Record<string, string>> | "stopped">(
              (resolve) => {
                waiting.set(requestId, { kind: "question", questions, resolve });
                emit({
                  type: "question.asked",
                  requestId,
                  questions: questions.map((entry) => ({
                    question: entry.question,
                    options: (entry.options ?? []).map((option) => option.label),
                  })),
                });
              },
            );
            const given = answers === "stopped" ? {} : answers;
            connection.respond(id, {
              answers: Object.fromEntries(
                questions.map((entry) => [entry.id, { answers: [given[entry.question] ?? ""] }]),
              ),
            });
            return;
          }
          if (method === "item/permissions/requestApproval") {
            // More access than the session was given is never granted from here.
            connection.respond(id, { permissions: {}, scope: "turn" });
            return;
          }
          if (method === "mcpServer/elicitation/request") {
            connection.respond(id, { action: "decline", content: null });
            return;
          }
          // An unknown request left unanswered would keep Codex waiting for ever.
          connection.refuse(id, `Atelier does not answer ${method}.`);
        })().catch(() => connection.refuse(id, `Atelier could not answer ${method}.`));
      },
      ended(detail) {
        over = `Codex stopped. ${detail}`.trim();
        release();
        wake.resolve();
        current?.id.resolve(undefined);
        current?.done.resolve({ status: "failed", error: over });
      },
    },
  );

  const fail = async (error: unknown): Promise<never> => {
    await connection.close();
    await hooks.close();
    throw error;
  };

  try {
    await connection.request("initialize", { clientInfo: CLIENT, capabilities: EXPERIMENTAL });
    connection.notify("initialized", {});
    const settings = threadSettings(options, start);
    if (start.resume === undefined) {
      const opened = Opened.parse(await connection.request("thread/start", settings));
      threadId = opened.thread.id;
      model = opened.model ?? model;
    } else if (start.fork === true) {
      const opened = Opened.parse(
        await connection.request("thread/fork", {
          threadId: start.resume,
          excludeTurns: true,
          ...(start.from === undefined ? {} : { lastTurnId: start.from.marker }),
          ...settings,
        }),
      );
      threadId = opened.thread.id;
      model = opened.model ?? model;
    } else {
      const opened = Opened.parse(
        await connection.request("thread/resume", {
          threadId: start.resume,
          excludeTurns: true,
          ...settings,
        }),
      );
      threadId = opened.thread.id;
      model = opened.model ?? model;
      if (start.from !== undefined) await rewind(connection, threadId, start.from.marker);
    }
  } catch (error) {
    return fail(error);
  }

  /**
   * Stops a turn, and then the commands it started. An interrupt by itself
   * ends the turn and leaves a running command to finish in the background.
   */
  const halt = async (thread: string, turnId: string): Promise<void> => {
    await connection.request("turn/interrupt", { threadId: thread, turnId });
    const running = Page(Terminal).safeParse(
      await connection
        .request("thread/backgroundTerminals/list", { threadId: thread })
        .catch(() => undefined),
    );
    if (!running.success) return;
    for (const { processId } of running.data.data) {
      await connection
        .request("thread/backgroundTerminals/terminate", { threadId: thread, processId })
        .catch(() => undefined);
    }
  };

  /**
   * What every turn of a session that plans is sent. A session that never
   * plans sends none of it.
   *
   * Plan mode is instructions to the model and not a lock, so two things hold
   * a plan turn to reading. Codex asks before anything it does not know to be
   * a plain read, and while a plan is being made the hooks refuse every such
   * request and every use of its file tool. Outside a closed folder the turn
   * is read-only to the sandbox as well. Inside one it keeps the folder's own
   * profile: Codex could not load a project's instructions under a read-only
   * profile of the same shape.
   */
  const turnSettings = (): Record<string, unknown> => {
    if (mode !== "plan") return {};
    return {
      collaborationMode: {
        mode: planning ? "plan" : "default",
        settings: { model: model ?? "", reasoning_effort: null, developer_instructions: null },
      },
      ...(start.closed === undefined
        ? { sandboxPolicy: planning ? sandboxPolicy(mode, true) : sandboxPolicy("ask", false) }
        : {}),
    };
  };

  /** Sends one prompt to Codex and waits for its turn to end. */
  const once = async (text: string): Promise<Finished> => {
    if (over !== "") return { status: "failed", error: over };
    const mine = { id: deferred<string | undefined>(), done: deferred<Finished>(), stop: false };
    current = mine;
    plan = undefined;
    failure = "";
    try {
      const started = Started.parse(
        await connection.request("turn/start", {
          threadId,
          input: [{ type: "text", text, text_elements: [] }],
          ...turnSettings(),
        }),
      );
      mine.id.resolve(started.turn.id);
    } catch (error) {
      mine.id.resolve(undefined);
      return {
        status: "failed",
        error: error instanceof Error ? error.message : "The turn did not start.",
      };
    }
    const finished = await mine.done.promise;
    return mine.stop && finished.status !== "failed"
      ? { ...finished, status: "interrupted" }
      : finished;
  };

  /** A question sent as a message still waits, and nothing has answered or ended it. */
  const unanswered = (): boolean =>
    later.length === 0 && asked.some((requestId) => waiting.has(requestId)) && over === "";

  /** One turn as Atelier sees it. It can take several of Codex's: a plan, its approval, and the work. */
  const turn = async (prompt: string): Promise<void> => {
    if (!announced) {
      announced = true;
      emit({
        type: "session.started",
        agentSessionId: threadId,
        folder: start.folder,
        programVersion: options.program.version,
        ...(model === undefined ? {} : { model }),
        permissionMode: mode,
      });
    }
    const before = totals;
    let text = prompt;
    let marker: string | undefined;
    let end: { outcome: "completed" | "failed" | "interrupted"; reason?: string };
    for (;;) {
      const finished = await once(text);
      marker = finished.id ?? marker;
      if (finished.status !== "completed") {
        const reason = finished.error ?? (failure === "" ? undefined : failure);
        end = {
          outcome: finished.status === "interrupted" ? "interrupted" : "failed",
          ...(reason === undefined ? {} : { reason }),
        };
        break;
      }
      if (planning && plan !== undefined) {
        const proposed = plan;
        const decision = await new Promise<Decision | "stopped">((resolve) => {
          const requestId = randomUUID();
          waiting.set(requestId, { kind: "plan", resolve });
          emit({ type: "plan.proposed", requestId, plan: proposed });
        });
        if (decision === "stopped") {
          end = { outcome: "interrupted" };
          break;
        }
        if (decision.kind === "allow") planning = false;
        text = decision.kind === "allow" ? IMPLEMENT : decision.reason;
        continue;
      }
      if (asked.length > 0 || later.length > 0) {
        // The agent asked without waiting and ended its turn. The answer is its next prompt.
        while (unanswered()) {
          wake = deferred<void>();
          await wake.promise;
        }
        asked.length = 0;
        const answers = later.splice(0);
        if (answers.length > 0) {
          text = answers.join("\n\n");
          continue;
        }
        end = { outcome: "interrupted" };
        break;
      }
      end = { outcome: "completed" };
      break;
    }
    current = undefined;
    if (totals !== undefined) emit(usageBetween(before, totals));
    emit({ type: "turn.ended", ...end, ...(marker === undefined ? {} : { marker }) });
  };

  const take = (requestId: string): Waiting => {
    const entry = waiting.get(requestId);
    if (entry === undefined) throw new Error(`No request ${requestId} is waiting.`);
    waiting.delete(requestId);
    return entry;
  };

  return {
    prompt(text) {
      tail = tail.then(() => turn(text)).catch(() => undefined);
    },
    onEvent(listener) {
      listeners.push(listener);
    },
    decide(requestId, decision) {
      const entry = take(requestId);
      if (entry.kind === "permission" || entry.kind === "plan") entry.resolve(decision);
      else throw new Error(`Request ${requestId} is a question. It takes an answer.`);
    },
    answer(requestId, answers) {
      const entry = take(requestId);
      if (entry.kind === "question") entry.resolve(answers);
      else if (entry.kind === "later") {
        entry.resolve({
          text: Object.entries(answers)
            .map(([question, answer]) => `${question}\n${answer}`)
            .join("\n\n"),
        });
      } else throw new Error(`Request ${requestId} is not a question.`);
    },
    answerServer() {
      throw new Unsupported("serverQuestions");
    },
    commands: () => Promise.resolve([]),
    servers: () => Promise.resolve([]),
    addServer: () => Promise.reject(new Unsupported("serverStatus")),
    setServer: () => Promise.reject(new Unsupported("serverStatus")),
    async interrupt() {
      const mine = current;
      // An interrupt does not settle what is waiting, so that is answered first.
      release();
      wake.resolve();
      if (mine === undefined) return;
      mine.stop = true;
      // Codex can confirm a turn before it exists. The interrupt waits for its id.
      const turnId = await mine.id.promise;
      if (turnId === undefined) return;
      await halt(threadId, turnId).catch(() => undefined);
    },
    async stopSubagent(subagentId) {
      const turnId = helpers.get(subagentId)?.turnId;
      if (turnId === undefined) throw new Error(`No helper ${subagentId} is working.`);
      await halt(subagentId, turnId);
    },
    async stop() {
      if (stopping) return;
      stopping = true;
      release();
      wake.resolve();
      await connection.close();
      await hooks.close();
      await tail;
    },
  };
}

/** Takes a resumed thread back to the end of one turn, dropping every turn after it. */
async function rewind(connection: Connection, threadId: string, marker: string): Promise<void> {
  let cursor: string | undefined;
  let found = false;
  for (;;) {
    const page = Page(Turn).parse(
      await connection.request("thread/turns/list", {
        threadId,
        sortDirection: "asc",
        itemsView: "notLoaded",
        limit: 100,
        ...(cursor === undefined ? {} : { cursor }),
      }),
    );
    for (const entry of page.data) {
      if (found) {
        await connection.request("thread/revert", { threadId, beforeTurnId: entry.id });
        return;
      }
      found = entry.id === marker;
    }
    if (page.nextCursor === undefined) break;
    cursor = page.nextCursor;
  }
  if (!found) throw new Error(`The conversation has no turn ${marker} to go back to.`);
}
