import type { ComponentProps } from "react";
import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Busy } from "../Icon/icons.ts";
import styles from "./Skeleton.module.css";

/**
 * A block standing in for content whose shape is known: the thread, the session list, a diff.
 * Give it the size of what will replace it. Show it only after 200ms of waiting, so a fast
 * load does not flash. It is hidden from screen readers: the region that is loading sets
 * `aria-busy`.
 */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="skeleton" aria-hidden className={cn(styles.skeleton, className)} {...props} />
  );
}

/**
 * For a short action with no known length: starting a runner, checking a key. Always beside
 * words that say what is happening, which are its children. Never in the thread: the agent
 * working is the working mark, not this.
 */
export function Spinner({ className, children, ...props }: ComponentProps<"span">) {
  return (
    <span data-slot="spinner" role="status" className={cn(styles.spinner, className)} {...props}>
      <span className={styles.spin}>
        <Icon icon={Busy} size={14} />
      </span>
      {children}
    </span>
  );
}

export interface ProgressProps extends Omit<ProgressPrimitive.Root.Props, "children"> {
  /** what is being done: "Cloning acme/storefront" */
  label: string;
}

/**
 * For work with a known length: cloning, indexing. A 4px bar with its label and a percentage.
 * `value` is from 0 to 100.
 */
export function Progress({ label, className, ...props }: ProgressProps) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={mergeClassName(styles.progress, className)}
      {...props}
    >
      <ProgressPrimitive.Label className={styles.label}>{label}</ProgressPrimitive.Label>
      <ProgressPrimitive.Value className={styles.value} />
      <ProgressPrimitive.Track className={styles.track}>
        <ProgressPrimitive.Indicator className={styles.indicator} />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  );
}
