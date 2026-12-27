import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import styles from "./Badge.module.css";

export const badgeVariants = cva(styles.badge, {
  variants: {
    /**
     * `secondary` and `outline` for kind and count; `success`, `warning`, `danger` and `agent`
     * for state; `ask`, `edit`, `run` and `risky` for the four trust classes.
     */
    variant: {
      secondary: styles.secondary,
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
  defaultVariants: { variant: "secondary" },
});

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export type BadgeProps = useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

/**
 * A short, static label for state, kind or count: one or two words, with an optional icon
 * before them. It is not clickable. A state badge always has an icon or a word, never colour
 * alone, and one that changes sits inside a `role="status"` region its parent owns.
 */
export function Badge({ className, variant = "secondary", render, ...props }: BadgeProps) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: badgeVariants({ variant, className }) }, props),
    // becomes data-slot and data-variant on the element
    state: { slot: "badge", variant },
  });
}

/** A count as a badge shows it: above 99 it reads "99+". */
export function formatCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}
