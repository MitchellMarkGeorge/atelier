import {
  Group,
  Panel,
  Separator,
  type GroupProps,
  type PanelProps,
  type SeparatorProps,
} from "react-resizable-panels";
import { cn } from "../../lib/cn.ts";
import styles from "./Resizable.module.css";

/**
 * Regions that share a space and can be resized against each other: the conversation and the
 * panel, or the two sheets of a split panel. From shadcn/ui's `resizable`, on
 * `react-resizable-panels`. Sizes are percentages of the group; a number is pixels.
 */
export function ResizablePanelGroup({ className, ...props }: GroupProps) {
  return (
    <Group data-slot="resizable-panel-group" className={cn(styles.group, className)} {...props} />
  );
}

/** One region. Give it a `minSize` so it can never be dragged away to nothing. */
export function ResizablePanel({ className, ...props }: PanelProps) {
  return <Panel data-slot="resizable-panel" className={cn(styles.panel, className)} {...props} />;
}

export interface ResizableHandleProps extends SeparatorProps {
  /** what it resizes, for a screen reader: "Resize the panel's two sheets" */
  "aria-label": string;
}

/**
 * The gap between two sheets, `size-sheet-gap` wide, where the window shows through. It is a
 * `separator` with a value: it drags, the arrow keys move it, and a double-click returns the
 * two sides to their starting sizes. A line shows in it while it is pointed at, focused or
 * dragged.
 */
export function ResizableHandle({ className, ...props }: ResizableHandleProps) {
  return (
    <Separator data-slot="resizable-handle" className={cn(styles.handle, className)} {...props} />
  );
}
