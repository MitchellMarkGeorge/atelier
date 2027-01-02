import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn.ts";
import styles from "./Alert.module.css";

const alertVariants = cva(styles.alert, {
  variants: {
    /**
     * `default`: information that changes how to read the page. `warning`: something to know
     * before going on. `destructive`: something failed. The icon and the words carry the meaning; the colour supports them.
     */
    variant: {
      default: undefined,
      warning: styles.warning,
      destructive: styles.destructive,
    },
  },
  defaultVariants: { variant: "default" },
});

/**
 * A message that stays on the page until its cause is gone, beside the thing it is about.
 * An icon, a title, then one or two sentences that say what happened and what to do, and at
 * most one action. Give it `role="alert"` when it appears in answer to something the person
 * did, and `role="status"` when it reports a state that lasts.
 */
export function Alert({
  className,
  variant = "default",
  ...props
}: ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      data-variant={variant}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

export function AlertTitle({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn(styles.title, className)} {...props} />;
}

export function AlertDescription({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="alert-description" className={cn(styles.description, className)} {...props} />
  );
}

export interface AlertActionProps extends ComponentProps<"div"> {
  /** at the right of the words, for a short button in a wide alert */
  beside?: boolean;
}

/** The one thing that can be done about it, under the words. */
export function AlertAction({ beside = false, className, ...props }: AlertActionProps) {
  return (
    <div
      data-slot="alert-action"
      className={cn(styles.action, beside && styles.beside, className)}
      {...props}
    />
  );
}
