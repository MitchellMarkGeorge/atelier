import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { formatDuration } from "../../lib/time.ts";
import { Icon } from "../Icon/index.ts";
import { Submenu, Thinking } from "../Icon/icons.ts";
import { StreamCaret } from "../Markdown/index.ts";
import styles from "./Reasoning.module.css";

export interface ReasoningProps extends Omit<ComponentProps<"div">, "children"> {
  /** the thought, or the agent's summary of it. Leave it out when the provider redacts it */
  children?: ReactNode;
  /** what it was about, once known: "about the mini-cart layout" */
  topic?: string;
  /** how long the agent thought, or has been thinking */
  durationMs: number;
  /** the agent is thinking now: the row reads "Thinking" and the text streams */
  live?: boolean;
}

/**
 * The agent's thinking as a step, so people can follow why without it crowding out what was
 * done. It opens by itself while live and closes when the thinking ends, unless the reader
 * opened or closed it by hand. A thought the provider redacts is a row with no body and no
 * chevron. Streaming thought is not announced: the turn's final message is.
 */
export function Reasoning({
  children,
  topic,
  durationMs,
  live = false,
  className,
  ...props
}: ReasoningProps) {
  // the reader's own choice, once they make one, outlasts the agent's
  const [chosen, setChosen] = useState<boolean>();
  const bodyId = useId();
  const open = chosen ?? live;
  const redacted = children === undefined || children === null || children === "";
  const row = (
    <>
      <Icon icon={Thinking} />
      <span className={styles.verb}>{live ? "Thinking" : "Thought"}</span>
      <span className={styles.topic}>{topic}</span>
      <span className={styles.meta}>
        {redacted && <span className={styles.srOnly}>, </span>}
        {formatDuration(durationMs)}
        {!redacted && (
          <span className={styles.chevron}>
            <Icon icon={Submenu} size={14} />
          </span>
        )}
      </span>
    </>
  );

  return (
    <div
      data-slot="reasoning"
      data-live={live || undefined}
      className={cn(styles.root, className)}
      {...props}
    >
      {redacted ? (
        <div className={styles.row}>{row}</div>
      ) : (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          className={cn(styles.row, styles.trigger)}
          onClick={() => setChosen(!open)}
        >
          {row}
        </button>
      )}
      {!redacted && open && (
        <div id={bodyId} className={styles.body}>
          {children}
          {live && <StreamCaret />}
        </div>
      )}
    </div>
  );
}
