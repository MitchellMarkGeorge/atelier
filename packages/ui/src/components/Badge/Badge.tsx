import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn.ts";
import { renderIcon, type IconSource } from "../Icon/index.ts";
import styles from "./Badge.module.css";

export const badgeVariants = cva(styles.badge, {
  variants: {
    /**
     * `neutral` and `outline` for kind and count; `success`, `warning`, `danger` and `agent` for
     * state; `ask`, `edit`, `run` and `risky` for the four trust classes.
     */
    variant: {
      neutral: styles.neutral,
      outline: styles.outline,
      success: styles.success,
      warning: styles.warning,
      danger: styles.danger,
      agent: styles.agent,
      ask: styles.ask,
      edit: styles.edit,
      run: styles.run,
      risky: styles.risky,
    },
  },
  defaultVariants: { variant: "neutral" },
});

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export interface BadgeProps extends ComponentProps<"span">, VariantProps<typeof badgeVariants> {
  /** a 12px icon before the words. A state badge always has an icon or a word, never colour alone */
  icon?: IconSource;
}

/**
 * A short, static label for state, kind or count: one or two words. It is not clickable.
 * A badge that changes sits inside a `role="status"` region its parent owns.
 */
export function Badge({ variant, icon, className, children, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant ?? "neutral"}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {renderIcon(icon, 12)}
      {children}
    </span>
  );
}

/** A count as a badge shows it: above 99 it reads "99+". */
export function formatCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}
