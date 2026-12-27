import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../../lib/cn.ts";
import { IconButton, type IconButtonProps } from "../Button/index.ts";
import styles from "./Attachment.module.css";

/** `done` is ready or sent; `error` could not be added. */
export type AttachmentState = "uploading" | "processing" | "error" | "done";

export interface AttachmentProps extends Omit<ComponentProps<"div">, "aria-label"> {
  /** the tile's name: the file and its state ("cart-empty.png, uploading 40%") */
  label: string;
  state?: AttachmentState;
}

/**
 * A file, image or design frame added to a prompt or comment: a tile with a thumbnail or type
 * icon, the name, its size or kind, and a remove button while composing. A sent one has no
 * remove button and opens on click, through an `AttachmentTrigger`.
 */
export function Attachment({ className, label, state = "done", ...props }: AttachmentProps) {
  return (
    <div
      data-slot="attachment"
      data-state={state}
      role="group"
      aria-label={label}
      className={cn(styles.attachment, className)}
      {...props}
    />
  );
}

/** The 28px thumbnail or type icon. An image child fills it. */
export function AttachmentMedia({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="attachment-media" className={cn(styles.media, className)} {...props} />;
}

export function AttachmentContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="attachment-content" className={cn(styles.content, className)} {...props} />
  );
}

export interface AttachmentTitleProps extends Omit<ComponentProps<"span">, "children"> {
  children: string;
}

/** How much of a name's end always shows: enough for an extension and a number before it. */
const TAIL = 8;

/** The name. Too long, it is cut in the middle, so its start and its extension both show. */
export function AttachmentTitle({ className, children, ...props }: AttachmentTitleProps) {
  const cut = children.length > TAIL * 2 ? children.length - TAIL : children.length;
  return (
    <span data-slot="attachment-title" className={cn(styles.title, className)} {...props}>
      <span className={styles.head}>{children.slice(0, cut)}</span>
      <span className={styles.tail}>{children.slice(cut)}</span>
    </span>
  );
}

/** The size or kind, the progress of an upload, or why it failed, in words. */
export function AttachmentDescription({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="attachment-description"
      className={cn(styles.description, className)}
      {...props}
    />
  );
}

export function AttachmentActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="attachment-actions" className={cn(styles.actions, className)} {...props} />
  );
}

/** A button on the tile. Remove is named with the file: "Remove cart-empty.png". */
export function AttachmentAction({ size = "sm", ...props }: IconButtonProps) {
  return <IconButton data-slot="attachment-action" size={size} {...props} />;
}

/**
 * Makes the whole tile open the attachment: an image in a lightbox, another file in the output
 * pane. It lies over the tile, under its actions.
 */
export function AttachmentTrigger({
  className,
  render,
  type,
  ...props
}: useRender.ComponentProps<"button">) {
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      { type: render ? type : (type ?? "button"), className: cn(styles.trigger, className) },
      props,
    ),
    state: { slot: "attachment-trigger" },
  });
}

/** The row of tiles above the composer or under a sent message. */
export function AttachmentGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="attachment-group" className={cn(styles.group, className)} {...props} />;
}
