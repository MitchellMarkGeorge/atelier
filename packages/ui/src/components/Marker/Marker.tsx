import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn.ts";
import styles from "./Marker.module.css";

export const markerVariants = cva(styles.marker, {
  variants: {
    /**
     * `default` is a centred caption. `separator` draws a rule either side of it, and
     * `border` a rule beneath.
     */
    variant: { default: undefined, separator: styles.separator, border: styles.border },
    /** `strong` is for the one marker a reader is looking for: "New since you left" */
    tone: { default: undefined, strong: styles.strong },
  },
  defaultVariants: { variant: "default", tone: "default" },
});

export type MarkerProps = useRender.ComponentProps<"div"> & VariantProps<typeof markerVariants>;

/**
 * A line in the thread that nobody said: someone joined, the agent was paused, a new day, "New
 * since you left". A centred caption with an icon. It is a note, not a message.
 */
export function Marker({
  className,
  variant = "default",
  tone = "default",
  render,
  ...props
}: MarkerProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { role: "note", className: markerVariants({ variant, tone, className }) },
      props,
    ),
    // becomes data-slot and data-variant on the element
    state: { slot: "marker", variant },
  });
}

/** The marker's icon. It is decoration: the words say what happened. */
export function MarkerIcon({ className, ...props }: ComponentProps<"span">) {
  return (
    <span data-slot="marker-icon" aria-hidden className={cn(styles.icon, className)} {...props} />
  );
}

/** The marker's words: "Maya joined from Slack · caught up at 10:11". */
export function MarkerContent({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="marker-content" className={cn(styles.content, className)} {...props} />;
}
