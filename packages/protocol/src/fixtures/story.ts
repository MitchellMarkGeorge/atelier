import type { Author, EventBody, EventType, SessionEvent } from "../event.ts";
import { ATELIER, CLAUDE, YOU, exampleId, exampleSession } from "./build.ts";
import type { Step } from "./build.ts";

const first = exampleId("turn", 1);
const second = exampleId("turn", 2);
const third = exampleId("turn", 3);

const PROMPTS = {
  fix: exampleId("prompt", 1),
  currency: exampleId("prompt", 2),
  tidy: exampleId("prompt", 3),
};

function during(turnId: Step["turnId"]) {
  return <Type extends EventType>(author: Author, type: Type, body: EventBody<Type>): Step => ({
    author,
    type,
    body,
    ...(turnId === undefined ? {} : { turnId }),
  });
}

const between = during(undefined);
const one = during(first);
const two = during(second);
const three = during(third);

const CART = `export function total(prices: number[]) {
  return prices.reduce((sum, price) => sum + price);
}
`;

/**
 * One session in a plain folder, from its first prompt to being put away. It
 * has what a screen must be able to draw: steps, reasoning, an approval and a
 * refusal, a prompt that waits, a question, a helper, a crash that is carried
 * on from, and a turn that is stopped.
 */
export const STORY: readonly SessionEvent[] = exampleSession(exampleId("session", 1), [
  between(YOU, "session.created", {
    title: "Fix the total of an empty cart",
    agent: "claude",
    permissions: "ask",
  }),
  between(YOU, "prompt.queued", {
    promptId: PROMPTS.fix,
    text: "The cart crashes when it is empty. Fix `total`, and add a test.",
  }),

  one(ATELIER, "turn.started", { promptId: PROMPTS.fix }),
  one(CLAUDE, "agent.started", { model: "example-small", programVersion: "2.1.358" }),
  one(CLAUDE, "reasoning", {
    messageId: "msg_1",
    summary: "An empty list has nothing to start the sum from. Read the function first.",
  }),
  one(CLAUDE, "message", { messageId: "msg_1", text: "I'll look at how the total is added up." }),
  one(CLAUDE, "tool.call", {
    toolCallId: "call_read",
    tool: "Read",
    input: { file_path: "cart.js" },
    action: { kind: "read", target: "cart.js" },
  }),
  one(CLAUDE, "tool.result", { toolCallId: "call_read", failed: false, output: CART }),
  one(CLAUDE, "tool.call", {
    toolCallId: "call_edit",
    tool: "Edit",
    input: {
      file_path: "cart.js",
      old_string: "sum + price)",
      new_string: "sum + price, 0)",
    },
    action: { kind: "change", target: "cart.js" },
  }),
  one(CLAUDE, "permission.request", {
    requestId: "ask_edit",
    toolCallId: "call_edit",
    tool: "Edit",
    input: {
      file_path: "cart.js",
      old_string: "sum + price)",
      new_string: "sum + price, 0)",
    },
    title: "Claude wants to edit cart.js",
  }),
  between(YOU, "prompt.queued", {
    promptId: PROMPTS.currency,
    text: "Then show the total with its currency.",
  }),
  one(YOU, "permission.answered", { requestId: "ask_edit", answer: "allow" }),
  one(CLAUDE, "tool.result", {
    toolCallId: "call_edit",
    failed: false,
    output: "The file cart.js has been updated.",
  }),
  one(CLAUDE, "tool.call", {
    toolCallId: "call_test",
    tool: "Bash",
    input: { command: "node --test && rm -rf coverage", description: "Run the tests" },
    action: { kind: "command", target: "node --test && rm -rf coverage" },
  }),
  one(CLAUDE, "permission.request", {
    requestId: "ask_test",
    toolCallId: "call_test",
    tool: "Bash",
    input: { command: "node --test && rm -rf coverage", description: "Run the tests" },
  }),
  one(YOU, "permission.answered", {
    requestId: "ask_test",
    answer: "deny",
    reason: "Keep the coverage folder.",
  }),
  one(CLAUDE, "tool.result", {
    toolCallId: "call_test",
    failed: true,
    output: "Keep the coverage folder.",
  }),
  one(CLAUDE, "tool.call", {
    toolCallId: "call_test_2",
    tool: "Bash",
    input: { command: "node --test", description: "Run the tests" },
    action: { kind: "command", target: "node --test" },
  }),
  one(CLAUDE, "tool.result", {
    toolCallId: "call_test_2",
    failed: false,
    output: "# tests 4\n# pass 4\n# fail 0",
  }),
  one(CLAUDE, "message", {
    messageId: "msg_2",
    text: "An empty cart now has a total of **0**. I added a test for it, and all 4 tests pass.",
  }),
  one(CLAUDE, "rate-limit", {
    status: "allowed",
    window: "five_hour",
    resetsAt: 1_798_902_000,
    used: 0.42,
  }),
  one(CLAUDE, "usage", {
    inputTokens: 2300,
    outputTokens: 610,
    cacheReadTokens: 21_400,
    costUsd: 0.0141,
  }),
  one(CLAUDE, "turn.ended", { outcome: "completed", reason: "end_turn", marker: "marker_1" }),

  two(ATELIER, "turn.started", { promptId: PROMPTS.currency }),
  two(CLAUDE, "agent.started", { model: "example-small", programVersion: "2.1.358" }),
  two(CLAUDE, "tool.call", {
    toolCallId: "call_helper",
    tool: "Task",
    input: { description: "Find where totals are shown" },
    action: { kind: "tool" },
  }),
  two(CLAUDE, "subagent.started", {
    subagentId: "task_1",
    toolCallId: "call_helper",
    description: "Find where totals are shown",
    kind: "Explore",
  }),
  two(CLAUDE, "tool.call", {
    toolCallId: "call_grep",
    tool: "Grep",
    input: { pattern: "total\\(" },
    action: { kind: "read", target: "total\\(" },
    parentToolCallId: "call_helper",
  }),
  two(CLAUDE, "tool.result", {
    toolCallId: "call_grep",
    failed: false,
    output: "page.js\nreceipt.js",
    parentToolCallId: "call_helper",
  }),
  two(CLAUDE, "subagent.ended", {
    subagentId: "task_1",
    outcome: "completed",
    summary: "Two files show a total: page.js and receipt.js.",
  }),
  two(CLAUDE, "tool.result", {
    toolCallId: "call_helper",
    failed: false,
    output: "Two files show a total: page.js and receipt.js.",
  }),
  two(ATELIER, "turn.resumed", { reason: "crash", crashes: 1 }),
  two(CLAUDE, "agent.started", { model: "example-small", programVersion: "2.1.358" }),
  two(CLAUDE, "question.asked", {
    requestId: "ask_currency",
    questions: [{ question: "Which currency is the default?", options: ["EUR", "USD"] }],
  }),
  two(YOU, "question.answered", {
    requestId: "ask_currency",
    answers: { "Which currency is the default?": "EUR" },
  }),
  two(CLAUDE, "message", {
    messageId: "msg_3",
    text: "Both places now show the total in euros, such as `€12.50`.",
  }),
  two(CLAUDE, "usage", { inputTokens: 3100, outputTokens: 890, cacheReadTokens: 40_200 }),
  two(CLAUDE, "turn.ended", { outcome: "completed", reason: "end_turn", marker: "marker_2" }),

  between(YOU, "prompt.queued", { promptId: PROMPTS.tidy, text: "Tidy up the styles too." }),
  three(ATELIER, "turn.started", { promptId: PROMPTS.tidy }),
  three(CLAUDE, "agent.started", { model: "example-small", programVersion: "2.1.358" }),
  three(CLAUDE, "message", { messageId: "msg_4", text: "I'll start with the cart page." }),
  three(YOU, "turn.stop-requested", {}),
  three(CLAUDE, "turn.ended", { outcome: "interrupted" }),

  between(YOU, "session.renamed", { title: "Cart totals" }),
  between(YOU, "session.state-changed", { state: "archived" }),
]);
