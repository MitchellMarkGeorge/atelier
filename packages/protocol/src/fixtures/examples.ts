import { EVENT_TYPES } from "../event.ts";
import type { Author, EventBody, EventType, SessionEvent } from "../event.ts";
import { ATELIER, CLAUDE, YOU, exampleId, exampleSession } from "./build.ts";

const promptId = exampleId("prompt", 1);
const checkpointId = exampleId("checkpoint", 1);
const rollbackId = exampleId("rollback", 1);
const ask = "ask_1";
const call = "call_1";
const command = { command: "pnpm test", description: "Run the tests" };

/**
 * For each type of event, the least a body can hold and then the most, and
 * others where a choice changes what a screen shows.
 */
const BODIES: {
  readonly [Type in EventType]: readonly [Author, ...ReadonlyArray<EventBody<Type>>];
} = {
  "session.created": [
    YOU,
    { title: "", agent: "claude", permissions: "ask" },
    { title: "Fix the empty cart total", agent: "claude", permissions: "plan" },
    { title: "Tidy the notes", agent: "claude", permissions: "skip" },
  ],
  "session.renamed": [YOU, { title: "Show a total of zero" }],
  "session.state-changed": [
    YOU,
    { state: "active" },
    { state: "ready" },
    { state: "merged" },
    { state: "archived" },
  ],
  "prompt.queued": [YOU, { promptId, text: "Fix the total of an empty cart." }],
  "prompt.changed": [YOU, { promptId, text: "Fix the total of an empty cart, and test it." }],
  "prompt.removed": [YOU, { promptId }],
  "turn.started": [ATELIER, { promptId }],
  "turn.stop-requested": [YOU, {}],
  "turn.resumed": [
    ATELIER,
    { reason: "crash", crashes: 1 },
    { reason: "restart", crashes: 0 },
    { reason: "answered", crashes: 1 },
    { reason: "asked", crashes: 3 },
  ],
  "turn.paused": [
    ATELIER,
    { reason: "crashes", crashes: 3 },
    { reason: "agent-failed", crashes: 0 },
  ],
  "turn.ended": [
    CLAUDE,
    { outcome: "completed" },
    { outcome: "completed", reason: "end_turn", marker: "marker_1" },
    { outcome: "failed", reason: "The program stopped.", died: true },
    { outcome: "interrupted" },
    { outcome: "held" },
  ],
  "agent.started": [
    CLAUDE,
    {},
    { model: "example-small", programVersion: "2.1.358", permissionMode: "default" },
  ],
  message: [
    CLAUDE,
    { messageId: "msg_1", text: "The total is now 0 for an empty cart." },
    { messageId: "msg_2", text: "Three files use it.", parentToolCallId: call },
  ],
  reasoning: [
    CLAUDE,
    { messageId: "msg_1", summary: "The sum starts from nothing, so an empty cart has no total." },
    { messageId: "msg_2", summary: "Look for other uses.", parentToolCallId: call },
  ],
  "tool.call": [
    CLAUDE,
    { toolCallId: call, tool: "Bash", input: command },
    {
      toolCallId: call,
      tool: "Bash",
      input: command,
      action: { kind: "command", target: "pnpm test" },
    },
    {
      toolCallId: "call_2",
      tool: "Read",
      input: { file_path: "cart.ts" },
      action: { kind: "read", target: "cart.ts" },
      parentToolCallId: call,
    },
    {
      toolCallId: "call_3",
      tool: "Edit",
      input: { file_path: "cart.ts" },
      action: { kind: "change", target: "cart.ts" },
    },
    {
      toolCallId: "call_4",
      tool: "mcp__tickets__find",
      input: {},
      action: { kind: "tool" },
    },
  ],
  "tool.result": [
    CLAUDE,
    { toolCallId: call, failed: false, output: "" },
    { toolCallId: call, failed: true, output: "1 test failed", parentToolCallId: "call_0" },
    { toolCallId: call, failed: false, output: "first line\n…\nlast line", omitted: 250_000 },
  ],
  "action.held": [CLAUDE, { toolCallId: call, tool: "Bash", input: command }],
  "subagent.started": [
    CLAUDE,
    { subagentId: "task_1", description: "Find where totals are shown" },
    {
      subagentId: "task_1",
      toolCallId: call,
      description: "Find where totals are shown",
      kind: "Explore",
      background: true,
    },
  ],
  "subagent.ended": [
    CLAUDE,
    { subagentId: "task_1", outcome: "stopped" },
    { subagentId: "task_1", outcome: "failed" },
    { subagentId: "task_1", outcome: "completed", summary: "Three files show a total." },
  ],
  usage: [
    CLAUDE,
    { inputTokens: 1200, outputTokens: 340 },
    {
      inputTokens: 1200,
      outputTokens: 340,
      cacheReadTokens: 18_000,
      cacheWriteTokens: 900,
      costUsd: 0.0132,
    },
  ],
  "rate-limit": [
    CLAUDE,
    { status: "allowed" },
    { status: "warning", window: "five_hour", resetsAt: 1_798_902_000, used: 0.91 },
    { status: "rejected", window: "seven_day", resetsAt: 1_799_300_000, used: 1 },
  ],
  "permission.request": [
    CLAUDE,
    { requestId: ask, tool: "Bash", input: command },
    {
      requestId: ask,
      toolCallId: call,
      tool: "Bash",
      input: command,
      title: "Claude wants to run the tests",
      subagentId: "task_1",
    },
  ],
  "permission.answered": [
    YOU,
    { requestId: ask, answer: "allow" },
    { requestId: ask, answer: "allow", input: { command: "pnpm test cart" } },
    { requestId: ask, answer: "deny", reason: "Only test the cart." },
  ],
  "plan.proposed": [
    CLAUDE,
    { requestId: ask, plan: "1. Start the sum at zero.\n2. Add a test for an empty cart." },
  ],
  "plan.answered": [
    YOU,
    { requestId: ask, answer: "approve" },
    { requestId: ask, answer: "deny", reason: "Test it first." },
  ],
  "question.asked": [
    CLAUDE,
    { requestId: ask, questions: [{ question: "What should it be called?", options: [] }] },
    {
      requestId: ask,
      questions: [
        { question: "Show the currency?", options: ["Yes", "No"] },
        { question: "How many decimals?", options: ["0", "2"] },
      ],
    },
  ],
  "question.answered": [
    YOU,
    { requestId: ask, answers: { "Show the currency?": "Yes", "How many decimals?": "2" } },
  ],
  "server.asked": [
    CLAUDE,
    { requestId: ask, server: "tickets", message: "Which project?" },
    {
      requestId: ask,
      server: "tickets",
      message: "Which project?",
      form: { type: "object", properties: { project: { type: "string" } } },
    },
  ],
  "server.answered": [YOU, { requestId: ask }, { requestId: ask, answers: { project: "Shop" } }],
  "request.closed": [
    ATELIER,
    { requestId: ask, reason: "turn-ended" },
    { requestId: ask, reason: "agent-stopped" },
  ],
  error: [
    ATELIER,
    { error: { code: "agent-failed", message: "The agent could not be started.", retry: true } },
  ],
  "file.changed": [
    CLAUDE,
    { files: [{ path: "src/cart.ts", change: "changed" }] },
    {
      toolCallId: call,
      files: [
        { repository: "shop", path: "src/cart.ts", change: "changed", added: 4, removed: 1 },
        { repository: "shop", path: "src/cart.test.ts", change: "added", added: 18, removed: 0 },
        { repository: "shop", path: "src/old.ts", change: "removed", added: 0, removed: 30 },
        { repository: "web", path: "total.ts", change: "renamed", from: "sum.ts" },
      ],
    },
  ],
  "checkpoint.saved": [
    ATELIER,
    { checkpointId, number: 1 },
    { checkpointId, number: 4, name: "Before the new layout" },
  ],
  "rollback.proposed": [YOU, { rollbackId, checkpointId, chatOnly: false }],
  "rollback.applied": [
    YOU,
    { rollbackId, checkpointId, chatOnly: true },
    {
      rollbackId,
      checkpointId,
      chatOnly: false,
      undoCheckpointId: exampleId("checkpoint", 2),
      kept: ["src/notes.md"],
    },
  ],
  "summary.written": [
    CLAUDE,
    {
      intent: "Show a total of zero for an empty cart.",
      decisions: ["The sum starts at zero, and the screen stays as it is."],
      changes: ["`total` in `src/cart.ts` starts at zero."],
      tested: ["A new test for an empty cart. All 12 tests pass."],
    },
  ],
  "pull-request.added": [
    YOU,
    {
      repository: "shop",
      number: 12,
      url: "https://github.com/example/shop/pull/12",
      title: "Show a total of zero",
      branch: "atelier/empty-cart",
      into: "main",
    },
  ],
  "pull-request.changed": [
    ATELIER,
    { repository: "shop", number: 12, state: "draft" },
    { repository: "shop", number: 12, state: "open" },
    { repository: "shop", number: 12, state: "merged" },
    { repository: "shop", number: 12, state: "closed" },
  ],
};

const BETWEEN_TURNS = /^(?:session|prompt|summary|pull-request|rollback)\./;

function examples(type: EventType): readonly SessionEvent[] {
  const [author, ...bodies] = BODIES[type];
  const turn = BETWEEN_TURNS.test(type) ? {} : { turnId: exampleId("turn", 1) };
  return exampleSession(
    exampleId("session", 1),
    bodies.map((body) => ({ type, body, author, ...turn })),
  );
}

/** Example events for every type, each with at least its smallest and its fullest body. */
export const EXAMPLES: ReadonlyMap<EventType, readonly SessionEvent[]> = new Map(
  EVENT_TYPES.map((type) => [type, examples(type)]),
);
