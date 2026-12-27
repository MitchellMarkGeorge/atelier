import { useState, type ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { formatDuration } from "../../lib/time.ts";
import { Icon } from "../Icon/index.ts";
import { Submenu } from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./Subagent.module.css";

export type SubagentState = "working" | "waiting" | "done" | "failed" | "stopped";

export interface SubagentData {
  id: string;
  /** what it was asked to do: a subagent is called by its task, never by an invented name */
  task: string;
  state: SubagentState;
  /**
   * Working: what it is doing now. Done: the first line of its report. Failed: the reason.
   * A parent with its own reads "Waiting for 2 subagents of its own".
   */
  detail?: string;
  /** how long it has run, or ran */
  durationMs: number;
  /** who stopped it, as the sentence ends: "you", "Sam" */
  stoppedBy?: string;
}

const DOT: Record<SubagentState, StatusDotState> = {
  working: "working",
  waiting: "waiting",
  done: "done",
  failed: "failed",
  stopped: "idle",
};

const STATE_WORDS: Record<SubagentState, string> = {
  working: "working",
  waiting: "waiting for you",
  done: "done",
  failed: "failed",
  stopped: "stopped",
};

const ORDER: readonly SubagentState[] = ["working", "waiting", "done", "failed", "stopped"];

function plural(count: number): string {
  return `${count} ${count === 1 ? "subagent" : "subagents"}`;
}

function ended(subagent: SubagentData): boolean {
  return subagent.state === "done" || subagent.state === "failed" || subagent.state === "stopped";
}

function rowText(subagent: SubagentData): string | undefined {
  if (subagent.state === "waiting") return "Waiting for you";
  if (subagent.state === "stopped") return `Stopped by ${subagent.stoppedBy ?? "you"}`;
  if (subagent.state === "failed") {
    return subagent.detail === undefined ? "Failed" : `Failed · ${subagent.detail}`;
  }
  return subagent.detail;
}

/** More than this many, and only the first few working ones show until asked. */
const MANY = 5;
const FIRST = 3;

export interface SubagentsProps extends Omit<ComponentProps<"div">, "children"> {
  subagents: readonly SubagentData[];
  /** opens a subagent's own tab */
  onOpen?: (id: string) => void;
  /** how long the whole group took, once every one has ended */
  totalMs?: number;
}

/**
 * Work the agent hands to others, in the thread: a group line ("3 subagents · 2 working, 1
 * done") that opens to a row each. When all have ended the group folds to one line with the
 * total time, unless the reader opened it. Past five, the first three working ones show, then
 * "Show 9 more". Finishing is announced once for the group.
 */
export function Subagents({ subagents, onOpen, totalMs, className, ...props }: SubagentsProps) {
  // the reader's own choice, once they make one, outlasts the group's
  const [chosen, setChosen] = useState<boolean>();
  const [all, setAll] = useState(false);
  const finished = subagents.every(ended);
  const open = chosen ?? !finished;

  const counts = ORDER.map((state) => {
    const count = subagents.filter((subagent) => subagent.state === state).length;
    return count > 0 ? `${count} ${STATE_WORDS[state]}` : undefined;
  }).filter(Boolean);
  const summary = finished
    ? `${plural(subagents.length)} finished${totalMs === undefined ? "" : ` · ${formatDuration(totalMs)}`}`
    : `${plural(subagents.length)} · ${counts.join(", ")}`;

  const many = subagents.length > MANY && !all;
  const working = subagents.filter((subagent) => subagent.state === "working");
  const shown = many ? (working.length >= FIRST ? working : subagents).slice(0, FIRST) : subagents;
  const hidden = subagents.length - shown.length;

  return (
    <div data-slot="subagents" className={cn(styles.root, className)} {...props}>
      <button
        type="button"
        aria-expanded={open}
        className={styles.summary}
        onClick={() => setChosen(!open)}
      >
        <span className={styles.chevron}>
          <Icon icon={Submenu} size={14} />
        </span>
        <span className={styles.summaryText}>{summary}</span>
      </button>
      {open && (
        <ul className={styles.rows}>
          {shown.map((subagent) => {
            const content = (
              <>
                <StatusDot state={DOT[subagent.state]} />
                <span className={styles.task}>{subagent.task}</span>
                <span className={styles.srOnly}>, {STATE_WORDS[subagent.state]}. </span>
                <span className={styles.detail}>{rowText(subagent)}</span>
                <span className={styles.time}>{formatDuration(subagent.durationMs)}</span>
                {onOpen && (
                  <span className={styles.open}>
                    <Icon icon={Submenu} size={14} />
                  </span>
                )}
              </>
            );
            return (
              <li key={subagent.id} data-state={subagent.state}>
                {onOpen ? (
                  <button type="button" className={styles.row} onClick={() => onOpen(subagent.id)}>
                    {content}
                  </button>
                ) : (
                  <div className={styles.row}>{content}</div>
                )}
              </li>
            );
          })}
          {hidden > 0 && (
            <li>
              <button type="button" className={styles.more} onClick={() => setAll(true)}>
                Show {hidden} more
              </button>
            </li>
          )}
        </ul>
      )}
      <span aria-live="polite" className={styles.srOnly}>
        {finished ? `${plural(subagents.length)} finished` : ""}
      </span>
    </div>
  );
}
