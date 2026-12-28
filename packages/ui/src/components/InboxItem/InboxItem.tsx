import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Icon } from "../Icon/index.ts";
import { Inbox as InboxIcon } from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./InboxItem.module.css";

/**
 * `approval` waits for the viewer. `ready` is a session ready for review. `problem` is a
 * runner or a key. The rest are what people did.
 */
export type InboxKind = "approval" | "ready" | "problem" | "mention" | "comment" | "invite";

const KIND: Record<InboxKind, { dot: StatusDotState; word: string }> = {
  approval: { dot: "waiting", word: "Waiting for you" },
  ready: { dot: "done", word: "Ready for review" },
  problem: { dot: "failed", word: "Problem" },
  mention: { dot: "idle", word: "Mention" },
  comment: { dot: "idle", word: "Comment" },
  invite: { dot: "idle", word: "Invite" },
};

/** Everything that wants the viewer, from any session. Approvals come first. */
export function Inbox({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul data-slot="inbox" aria-label="Inbox" className={cn(styles.list, className)} {...props} />
  );
}

export interface InboxItemProps {
  kind: InboxKind;
  /** what happened: "Approve push to origin", "Maya mentioned you" */
  title: string;
  /** "40s", "3h" */
  time: string;
  /** who it is from, for their picture in the note */
  person?: { name: string; presence?: AvatarProps["presence"] };
  /** the person or agent, and the session: "From Jonas’s prompt in Checkout: retry failed payment" */
  note: string;
  unread?: boolean;
  /** the one that is open beside the list */
  selected?: boolean;
  /** goes to the exact event in its session: `<a href="…" />`. Left out, the title is a button */
  render?: ReactElement;
  onOpen?: () => void;
  /** an approval's buttons, which work as they do in the thread */
  children?: ReactNode;
  /**
   * it has been answered, by the viewer or by someone else: "You approved · 10:42". It takes
   * the buttons' place
   */
  receipt?: string;
}

/** One thing that wants the viewer's attention. Its title goes to the event in its session. */
export function InboxItem({
  kind,
  title,
  time,
  person,
  note,
  unread = false,
  selected = false,
  render,
  onOpen,
  children,
  receipt,
}: InboxItemProps) {
  const { dot, word } = KIND[kind];
  const link = useRender({
    defaultTagName: "button",
    render,
    props: {
      className: styles.title,
      children: title,
      ...(render === undefined ? { type: "button" as const } : {}),
      ...(selected ? { "aria-current": "true" as const } : {}),
      ...(onOpen ? { onClick: onOpen } : {}),
    },
  });
  return (
    <li
      data-slot="inbox-item"
      data-unread={unread || undefined}
      data-selected={selected || undefined}
      className={styles.item}
    >
      <span className={styles.mark}>
        <StatusDot
          state={receipt === undefined ? dot : "idle"}
          label={unread ? `${word}, unread` : word}
        />
      </span>
      {link}
      <span className={styles.time}>{time}</span>
      <span className={styles.note}>
        {person && (
          <Avatar
            name={person.name}
            size="sm"
            decorative
            {...(person.presence === undefined ? {} : { presence: person.presence })}
          />
        )}
        <span className={styles.words}>{note}</span>
      </span>
      {receipt === undefined ? (
        children !== undefined && <span className={styles.actions}>{children}</span>
      ) : (
        <span role="status" className={styles.receipt}>
          {receipt}
        </span>
      )}
    </li>
  );
}

/** Nothing needs the viewer: what would show here. */
export function InboxEmpty() {
  return (
    <div data-slot="inbox-empty" className={styles.empty}>
      <Icon icon={InboxIcon} />
      <p className={styles.emptyTitle}>Nothing needs you</p>
      <p className={styles.words}>Approvals, mentions and finished sessions show up here.</p>
    </div>
  );
}
