import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../../lib/cn.ts";
import styles from "./Message.module.css";

export interface MessageProps extends Omit<ComponentProps<"article">, "aria-label"> {
  /** who said it, as a screen reader hears it: "You said", "Maya said", "Claude said" */
  label: string;
  /**
   * `person` has a bubble. `agent` has none: its prose sits on the page.
   */
  from?: "person" | "agent";
  /** `end` puts your own message on the right with no avatar, when you work alone */
  align?: "start" | "end";
  /** text is still arriving */
  streaming?: boolean;
  /**
   * you have just sent it: it rises out of the message box it was typed in. Only for the person
   * who sent it, and only then. Everyone else's words, and the agent's, simply appear
   */
  justSent?: boolean;
}

/**
 * A message in the thread from a person or an agent. Put a `MessageAvatar` first (not on your
 * own, alone), then a `MessageHeader`, the `MessageBody`, and a `MessageMeta` for the line
 * beneath: a prompt's checkpoint, or what happened to it. A system line is a `Marker`.
 */
export function Message({
  label,
  from = "person",
  align = "start",
  streaming = false,
  justSent = false,
  className,
  ...props
}: MessageProps) {
  return (
    <article
      data-slot="message"
      data-from={from}
      data-align={align}
      data-just-sent={justSent || undefined}
      aria-label={label}
      aria-busy={streaming || undefined}
      className={cn(styles.message, className)}
      {...props}
    />
  );
}

/** The author's mark: a person's `Avatar`, or an agent's square. */
export function MessageAvatar({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-avatar" className={cn(styles.avatar, className)} {...props} />;
}

/** Name, time, and a chip for where it came from or who can see it. */
export function MessageHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-header" className={cn(styles.header, className)} {...props} />;
}

/** The author's name, always in ink. For an agent it says whose: "Claude · Sam's agent". */
export function MessageName({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="message-name" className={cn(styles.name, className)} {...props} />;
}

export interface MessageTimeProps extends Omit<ComponentProps<"time">, "dateTime" | "title"> {
  time: Date;
}

const short = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const full = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "short" });

/** When it was said. The full date is in its title. */
export function MessageTime({ time, className, children, ...props }: MessageTimeProps) {
  return (
    <time
      data-slot="message-time"
      dateTime={time.toISOString()}
      title={full.format(time)}
      className={cn(styles.time, className)}
      {...props}
    >
      {children ?? short.format(time)}
    </time>
  );
}

/** What was said. A person's is a bubble on `human-subtle`; an agent's is prose on the page. */
export function MessageBody({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-body" className={cn(styles.body, className)} {...props} />;
}

/**
 * A bordered block under a suggestion: the change it proposes, and its actions. The owner
 * sees Send to Claude and Dismiss; everyone else sees who it is waiting for.
 */
export function MessageProposal({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-proposal" className={cn(styles.proposal, className)} {...props} />;
}

/** The line beneath: a prompt's checkpoint, "Maya was told", or that someone has not joined yet. */
export function MessageMeta({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-meta" className={cn(styles.meta, className)} {...props} />;
}

/** Copy, comment on this, link to this moment. They show on hover or focus. */
export function MessageActions({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-actions" className={cn(styles.actions, className)} {...props} />;
}

export type MentionProps = useRender.ComponentProps<"span"> & {
  /** an agent's mention is tinted as the agent is */
  agent?: boolean;
};

/** A mention of a person or an agent in a prompt. Pass `render={<a href="…" />}` to link it. */
export function Mention({ agent = false, className, render, ...props }: MentionProps) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: cn(styles.mention, className) }, props),
    state: { slot: "mention", agent },
  });
}
