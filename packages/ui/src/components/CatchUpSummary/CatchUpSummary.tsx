import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Close } from "../Icon/icons.ts";
import { Skeleton } from "../Skeleton/index.ts";
import styles from "./CatchUpSummary.module.css";

export interface CatchUpSummaryProps {
  /** who it is for. Nobody else sees it */
  reader: string;
  agent?: { name: string; mark?: ReactNode };
  /** the time it covers: "10:02 to 10:11" */
  covers?: string;
  /** they have been here before: how long they were away. "40 min" */
  away?: string;
  /** two sentences at most each */
  goal?: ReactNode;
  soFar?: ReactNode;
  /** the mention that brought them, in its author's words. Left out when nothing was asked */
  asked?: { by: { name: string; presence?: AvatarProps["presence"] }; words: string };
  generating?: boolean;
  /**
   * it could not be written, because the runner is offline: what to say, over what is known
   * without it (the title, the brief, the last system lines)
   */
  offline?: { reason: string; known: ReactNode };
  /** ordinary buttons. The first goes to the one thing they were asked to look at */
  children?: ReactNode;
  /** folded to one line at the top of the thread */
  dismissed?: boolean;
  onDismiss?: () => void;
  onShow?: () => void;
}

/**
 * What a person sees first when they join a session that is under way: the goal, what has
 * happened, and what is being asked of them. It is private to the reader and never enters the
 * thread. It comes first in reading order and focus goes to its heading. Esc dismisses it.
 */
export function CatchUpSummary({
  reader,
  agent = { name: "Claude" },
  covers,
  away,
  goal,
  soFar,
  asked,
  generating = false,
  offline,
  children,
  dismissed = false,
  onDismiss,
  onShow,
}: CatchUpSummaryProps) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!dismissed) heading.current?.focus();
  }, [dismissed]);

  if (dismissed) {
    return (
      <Button variant="link" size="sm" onClick={onShow}>
        Show your catch-up
      </Button>
    );
  }

  const lines = (
    <>
      <Skeleton className={styles.bar} />
      <Skeleton className={styles.bar} />
    </>
  );
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc, from anywhere inside
    <section
      data-slot="catch-up-summary"
      aria-labelledby={titleId}
      aria-busy={generating}
      className={styles.card}
      onKeyDown={(event) => {
        if (event.key === "Escape") onDismiss?.();
      }}
    >
      <div className={styles.head}>
        <AgentMark
          name={agent.name}
          size="sm"
          {...(agent.mark === undefined ? {} : { mark: agent.mark })}
        />
        <h2 ref={heading} id={titleId} tabIndex={-1} className={styles.title}>
          {away === undefined
            ? `Catch-up for you, ${reader}`
            : `Since you were last here · ${away}`}
        </h2>
        {covers !== undefined && <span className={styles.quiet}>Covers {covers}</span>}
        <IconButton icon={Close} label="Dismiss catch-up" size="sm" onClick={onDismiss} />
      </div>
      {offline ? (
        <>
          <p role="status" className={styles.quiet}>
            {offline.reason}
          </p>
          <div className={styles.prose}>{offline.known}</div>
        </>
      ) : (
        <>
          {(goal !== undefined || generating) && (
            <div className={styles.section}>
              <h3 className={styles.heading}>The goal</h3>
              <div className={styles.prose}>{goal ?? lines}</div>
            </div>
          )}
          {(soFar !== undefined || generating) && (
            <div className={styles.section}>
              <h3 className={styles.heading}>So far</h3>
              <div className={styles.prose}>{soFar ?? lines}</div>
            </div>
          )}
          {asked && (
            <div className={styles.section}>
              <h3 className={styles.heading}>Asked of you</h3>
              <p className={cn(styles.prose, styles.asked)}>
                <Avatar
                  name={asked.by.name}
                  size="sm"
                  decorative
                  {...(asked.by.presence === undefined ? {} : { presence: asked.by.presence })}
                />
                <span>
                  {asked.by.name.split(" ")[0]}: “{asked.words}”
                </span>
              </p>
            </div>
          )}
        </>
      )}
      {children !== undefined && <div className={styles.actions}>{children}</div>}
    </section>
  );
}
