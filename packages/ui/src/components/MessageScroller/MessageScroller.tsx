import type { ComponentProps } from "react";
import {
  MessageScroller as MessageScrollerPrimitive,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
} from "@shadcn/react/message-scroller";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Latest } from "../Icon/icons.ts";
import styles from "./MessageScroller.module.css";

/** How near the bottom, in pixels, still counts as being there. */
const EDGE = 80;

/**
 * Holds the thread's scroll state. Everything that reads or moves it goes inside: the
 * scroller, and whatever sends a prompt, which calls `useMessageScroller().scrollToEnd()`.
 * It follows new content only while the reader is within 80px of the bottom. Pass
 * `defaultScrollPosition="last-anchor"` to open on the item marked `scrollAnchor`.
 */
export function MessageScrollerProvider({
  scrollEdgeThreshold = EDGE,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Provider>) {
  return <MessageScrollerPrimitive.Provider scrollEdgeThreshold={scrollEdgeThreshold} {...props} />;
}

/** The thread's region. Give it a height; the viewport inside it scrolls. */
export function MessageScroller({
  className,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Root>) {
  return (
    <MessageScrollerPrimitive.Root
      data-slot="message-scroller"
      className={cn(styles.root, className)}
      {...props}
    />
  );
}

/**
 * What scrolls. It takes focus, so End jumps to the latest and Home to the start. When older
 * events are added above, what is on screen stays where it is.
 */
export function MessageScrollerViewport({
  className,
  "aria-label": label = "Thread",
  preserveScrollOnPrepend = true,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Viewport>) {
  return (
    <MessageScrollerPrimitive.Viewport
      data-slot="message-scroller-viewport"
      aria-label={label}
      preserveScrollOnPrepend={preserveScrollOnPrepend}
      className={cn(styles.viewport, className)}
      {...props}
    />
  );
}

/**
 * The column of messages, turns and markers, in event order: no wider than `size-thread-max`
 * and centred. It is a log, so additions are announced politely.
 */
export function MessageScrollerContent({
  className,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Content>) {
  return (
    <MessageScrollerPrimitive.Content
      data-slot="message-scroller-content"
      className={cn(styles.content, className)}
      {...props}
    />
  );
}

/**
 * One event in the thread. `scrollAnchor` marks the one to open on: the first unread event,
 * under its "New since you left" marker.
 */
export function MessageScrollerItem({
  className,
  scrollAnchor = false,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Item>) {
  return (
    <MessageScrollerPrimitive.Item
      data-slot="message-scroller-item"
      scrollAnchor={scrollAnchor}
      className={cn(styles.item, className)}
      {...props}
    />
  );
}

/**
 * The "jump to latest" pill at the bottom centre. It shows only when scrolled up. Its
 * children say how much is new and what is happening: "2 new · agent is working".
 */
export function MessageScrollerButton({
  direction = "end",
  className,
  children,
  render,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Button>) {
  return (
    <MessageScrollerPrimitive.Button
      data-slot="message-scroller-button"
      data-direction={direction}
      direction={direction}
      className={cn(styles.button, className)}
      render={render ?? <Button variant="outline" size="sm" />}
      {...props}
    >
      <Icon icon={Latest} />
      {children ?? (direction === "end" ? "Jump to latest" : "Jump to start")}
    </MessageScrollerPrimitive.Button>
  );
}

export { useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility };
