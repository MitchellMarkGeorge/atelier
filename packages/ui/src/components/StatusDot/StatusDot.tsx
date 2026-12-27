import { cn } from "../../lib/cn.ts";
import styles from "./StatusDot.module.css";

/**
 * `working` is the agent or a subagent at work, `waiting` is waiting for a person, `done`
 * ended well, `failed` ended badly, and `idle` is ready, paused or stopped.
 */
export type StatusDotState = "working" | "waiting" | "done" | "failed" | "idle";

export interface StatusDotProps {
  state: StatusDotState;
  /**
   * The state in words. Give it wherever no word sits beside the dot: the dots differ by
   * colour alone, so the word must reach the accessible name.
   */
  label?: string;
  className?: string;
}

/** State as one 8px dot in one of five colours. Its word sits beside it, or is its `label`. */
export function StatusDot({ state, label, className }: StatusDotProps) {
  return (
    <span
      data-slot="status-dot"
      data-state={state}
      className={cn(styles.dot, className)}
      {...(label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    />
  );
}
