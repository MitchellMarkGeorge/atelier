import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./AgentStatus.module.css";

export type AgentState =
  | { kind: "working"; /** whose prompt it is, in a shared session: "Maya" */ for?: string }
  /** it has replied, and what it started is still running */
  | { kind: "subagents"; count: number }
  /** an approval or a question. `on`: who has to answer, when it is not the viewer */
  | { kind: "waiting"; on?: string }
  | { kind: "done" }
  | { kind: "idle" }
  /** `by`: "Sam". `until`: "Sam’s MacBook is back" */
  | { kind: "paused"; by?: string; until?: string };

const DOT: Record<AgentState["kind"], StatusDotState> = {
  working: "working",
  subagents: "working",
  waiting: "waiting",
  done: "done",
  idle: "idle",
  paused: "idle",
};

function wordsFor(agent: string, state: AgentState): string {
  switch (state.kind) {
    case "working":
      return state.for === undefined
        ? `${agent} is working`
        : `${agent} is working for ${state.for}`;
    case "subagents":
      return `${agent} is waiting for ${state.count} ${state.count === 1 ? "subagent" : "subagents"}`;
    case "waiting":
      return `${agent} is waiting for ${state.on ?? "you"}`;
    case "done":
      return `${agent} is done`;
    case "idle":
      return `${agent} is ready for the next prompt`;
    default:
      if (state.until !== undefined) return `${agent} is paused until ${state.until}`;
      return state.by === undefined ? `${agent} is paused` : `Paused by ${state.by}`;
  }
}

export interface AgentStatusProps {
  agent: string;
  /** the maker's mark. The app provides it */
  mark?: ReactNode;
  state: AgentState;
  /** how long it has been working or waiting: "12s" */
  elapsed?: string;
  className?: string;
}

/**
 * What the agent is doing, as the last line of the thread. It is always there. While the agent
 * works its square has the working outline, and the words turn amber only while it waits for a
 * person. The words are read out when they change; the seconds are not.
 */
export function AgentStatus({ agent, mark, state, elapsed, className }: AgentStatusProps) {
  const urgent = state.kind === "done" || (state.kind === "waiting" && state.on === undefined);
  return (
    <div data-slot="agent-status" data-state={state.kind} className={cn(styles.line, className)}>
      <AgentMark
        name={agent}
        working={state.kind === "working"}
        {...(mark === undefined ? {} : { mark })}
      />
      <StatusDot state={DOT[state.kind]} />
      <span role="status" aria-live={urgent ? "assertive" : "polite"} className={styles.words}>
        {wordsFor(agent, state)}
      </span>
      {elapsed !== undefined && <span className={styles.elapsed}>{elapsed}</span>}
    </div>
  );
}
