import type { ReactElement, ReactNode } from "react";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./SessionListItem.module.css";

export type SessionState = "working" | "waiting" | "done" | "idle" | "paused" | "offline";

const STATE: Record<SessionState, { dot: StatusDotState; word: string }> = {
  working: { dot: "working", word: "Working" },
  waiting: { dot: "waiting", word: "Waiting for you" },
  done: { dot: "done", word: "Done" },
  idle: { dot: "idle", word: "Idle" },
  paused: { dot: "idle", word: "Paused" },
  offline: { dot: "failed", word: "Offline" },
};

export interface SessionListItemProps {
  title: string;
  state: SessionState;
  /** your own session: the agent that works in it */
  agent?: { name: string; mark?: ReactNode };
  /** someone else's session: its owner, whose name is the second line unless `note` is given */
  owner?: { name: string; presence?: AvatarProps["presence"] };
  /**
   * The second line. On your own row it shows only while the session waits on you, and names
   * the exact thing: "Approve push to origin · from Jonas". In To review it says who asked and
   * how much there is: "Jonas asked · 4 files".
   */
  note?: string;
  /** how long ago it last changed, short: "now", "21m", "2d" */
  time: string;
  /** the full time, for the time's tooltip */
  timestamp?: string;
  /** something new since the viewer last looked: the title is heavier */
  unread?: boolean;
  /** the session that is shown */
  current?: boolean;
  /** the link itself: `<a href="…" />`. Left out, the row is a button */
  render?: ReactElement;
  onClick?: () => void;
  /** row actions (pin, more) that take the time's place while the row is pointed at or focused */
  actions?: ReactNode;
  className?: string;
}

/**
 * One session in the sidebar. It answers what it is, what state it is in, and whether it needs
 * the viewer. Your own is one 30px line: the agent's mark with the state dot, the title and the
 * time. Someone else's is 44px, with the owner's avatar and their name under the title. The
 * whole row is one link, whose name is its title, its agent or owner, its state, its second line
 * and its time, because the dot differs by colour alone.
 */
export function SessionListItem({
  title,
  state,
  agent,
  owner,
  note,
  time,
  timestamp,
  unread = false,
  current = false,
  render,
  onClick,
  actions,
  className,
}: SessionListItemProps) {
  const { dot, word } = STATE[state];
  const second = note ?? owner?.name;
  // your own session waits for you: what for matters, and since when does not
  const asks = state === "waiting" && note !== undefined && !owner;
  // the row's name is its text: title, whose it is, its state, the second line, the time
  const whose = owner ? `${owner.name}’s session` : agent?.name;
  const content = (
    <>
      <span className={styles.who} title={word}>
        {owner ? (
          <Avatar
            name={owner.name}
            decorative
            {...(owner.presence === undefined ? {} : { presence: owner.presence })}
          />
        ) : (
          <AgentMark
            name={agent?.name ?? ""}
            size="sm"
            {...(agent?.mark ? { mark: agent.mark } : {})}
          />
        )}
        <StatusDot state={dot} className={cn(styles.dot)} />
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        <span className={styles.srOnly}>
          {whose === undefined ? "" : `, ${whose}`}, {word}
          {second === undefined ? "" : ", "}
        </span>
        {second !== undefined && <span className={styles.note}>{second}</span>}
      </span>
      {!asks && (
        <span className={styles.time} title={timestamp}>
          <span className={styles.srOnly}>, </span>
          {time}
        </span>
      )}
    </>
  );
  const link = useRender({
    defaultTagName: "button",
    render,
    props: {
      className: styles.link,
      children: content,
      ...(render === undefined ? { type: "button" as const } : {}),
      ...(current ? { "aria-current": "page" as const } : {}),
      ...(onClick ? { onClick } : {}),
    },
  });
  return (
    <div
      data-slot="session-list-item"
      data-kind={owner ? "shared" : "own"}
      data-asks={asks || undefined}
      data-unread={unread || undefined}
      data-current={current || undefined}
      data-actions={actions === undefined ? undefined : true}
      className={cn(styles.row, className)}
    >
      {link}
      {actions !== undefined && <span className={styles.actions}>{actions}</span>}
    </div>
  );
}
