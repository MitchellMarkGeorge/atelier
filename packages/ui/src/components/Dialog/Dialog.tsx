import type { ComponentProps } from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Button, type ButtonProps } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Close } from "../Icon/icons.ts";
import styles from "./Dialog.module.css";

/**
 * A focused task that must be answered before anything else: rename, share, enter a key.
 * Esc, the close button and a press outside close it. Focus goes to its first field and
 * returns to the trigger. For something that cannot be undone, use an `AlertDialog`.
 */
export function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

export function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

export function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

export interface DialogContentProps extends DialogPrimitive.Popup.Props {
  /** the close button at the top right. On by default */
  showCloseButton?: boolean;
}

/** The panel, on a scrim: 420px, `radius-xl`, a hairline ring and 16px of padding. */
export function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      {/* Base UI leaves the scrim out of a dialog on top of another, which then looks part of it */}
      <DialogPrimitive.Backdrop forceRender data-slot="dialog-overlay" className={styles.overlay} />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={mergeClassName(styles.content, className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={<Button variant="ghost" size="icon-sm" className={styles.close} />}
            aria-label="Close"
          >
            <Icon icon={Close} />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cn(styles.header, className)} {...props} />;
}

/** The actions, right-aligned, with the confirming one last. */
export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="dialog-footer" className={cn(styles.footer, className)} {...props} />;
}

export function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={mergeClassName(styles.title, className)}
      {...props}
    />
  );
}

export function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={mergeClassName(styles.description, className)}
      {...props}
    />
  );
}

/**
 * A confirmation of something that cannot be undone: a rollback, removing a person. It has no
 * close button, and neither Esc nor a press outside dismisses it without an answer: only its two
 * actions close it. The confirming button repeats the verb and the object ("Remove Jonas"),
 * never "OK".
 */
export function AlertDialog(props: AlertDialogPrimitive.Root.Props) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

export function AlertDialogTrigger(props: AlertDialogPrimitive.Trigger.Props) {
  return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />;
}

export function AlertDialogContent({ className, ...props }: AlertDialogPrimitive.Popup.Props) {
  return (
    <AlertDialogPrimitive.Portal>
      {/* on top of another dialog too, as in `DialogContent` */}
      <AlertDialogPrimitive.Backdrop
        forceRender
        data-slot="alert-dialog-overlay"
        className={styles.overlay}
      />
      <AlertDialogPrimitive.Popup
        data-slot="alert-dialog-content"
        className={mergeClassName(styles.content, className)}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  );
}

export function AlertDialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="alert-dialog-header" className={cn(styles.header, className)} {...props} />
  );
}

export function AlertDialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="alert-dialog-footer" className={cn(styles.footer, className)} {...props} />
  );
}

export function AlertDialogTitle({ className, ...props }: AlertDialogPrimitive.Title.Props) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={mergeClassName(styles.title, className)}
      {...props}
    />
  );
}

export function AlertDialogDescription({
  className,
  ...props
}: AlertDialogPrimitive.Description.Props) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={mergeClassName(styles.description, className)}
      {...props}
    />
  );
}

/** The confirming action. Give it `variant="destructive"` when it destroys something. */
export function AlertDialogAction(props: ButtonProps) {
  return <Button data-slot="alert-dialog-action" {...props} />;
}

/** Cancel, the safe choice. Focus starts here. */
export function AlertDialogCancel({
  variant = "outline",
  size = "default",
  ...props
}: AlertDialogPrimitive.Close.Props & Pick<ButtonProps, "variant" | "size">) {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-cancel"
      render={<Button variant={variant} size={size} />}
      {...props}
    />
  );
}
