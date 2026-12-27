import type { ComponentProps } from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Close } from "../Icon/icons.ts";
import styles from "./Sheet.module.css";

/**
 * A panel that slides over the page from an edge, for content too large for a popover that
 * should not replace the page: the output pane in a narrow window, session settings. Esc, the
 * close button and a press on the scrim close it.
 */
export function Sheet(props: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

export function SheetTrigger(props: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

export function SheetClose(props: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

const sheetContentVariants = cva(styles.content, {
  variants: {
    /** the edge it slides from: the output pane from the right, the sidebar from the left */
    side: {
      right: styles.right,
      left: styles.left,
    },
  },
  defaultVariants: { side: "right" },
});

export interface SheetContentProps
  extends SheetPrimitive.Popup.Props, VariantProps<typeof sheetContentVariants> {
  showCloseButton?: boolean;
}

/** The panel: 340px wide, or nine tenths of a small window. Its body scrolls. */
export function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: SheetContentProps) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Backdrop data-slot="sheet-overlay" className={styles.overlay} />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={side}
        className={mergeClassName(sheetContentVariants({ side }), className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={<Button variant="ghost" size="icon-sm" className={styles.close} />}
            aria-label="Close"
          >
            <Icon icon={Close} />
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}

/** The strip at the top, with the title. It does not scroll. */
export function SheetHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sheet-header" className={cn(styles.header, className)} {...props} />;
}

/** What scrolls. */
export function SheetBody({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sheet-body" className={cn(styles.body, className)} {...props} />;
}

export function SheetFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sheet-footer" className={cn(styles.footer, className)} {...props} />;
}

export function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={mergeClassName(styles.title, className)}
      {...props}
    />
  );
}

export function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={mergeClassName(styles.description, className)}
      {...props}
    />
  );
}
