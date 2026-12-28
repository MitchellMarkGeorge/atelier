import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./ScrollArea.module.css";

/**
 * A region that scrolls by itself, with a thin thumb over its content that shows while it
 * scrolls or is pointed at. The thread, the sidebar and the output pane each are one; the page
 * never scrolls. It scrolls up and down only. Give it a size, and an `aria-label`: it takes keyboard focus so it can be
 * scrolled with the arrow keys.
 */
export function ScrollArea({
  className,
  children,
  "aria-label": label,
  ...props
}: ScrollAreaPrimitive.Root.Props) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={mergeClassName(styles.root, className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        data-slot="scroll-area-viewport"
        role="region"
        aria-label={label}
        tabIndex={0}
        className={styles.viewport}
        // Base UI scrolls both ways, and then macOS lets the content bounce sideways even when
        // nothing is wider than the region
        style={{ overflow: "hidden scroll" }}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
    </ScrollAreaPrimitive.Root>
  );
}

export function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      className={mergeClassName(styles.scrollbar, className)}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb data-slot="scroll-area-thumb" className={styles.thumb} />
    </ScrollAreaPrimitive.Scrollbar>
  );
}
