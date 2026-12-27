import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { mergeClassName } from "../../lib/cn.ts";
import { Check, Mixed } from "../Icon/icons.ts";
import styles from "./Checkbox.module.css";

/**
 * Turns one option on or off, or picks several items from a list. `indeterminate` is the mixed
 * state of a parent whose children are partly chosen. For a setting that applies at once, use
 * a `Switch`. Put it in a horizontal `Field`, whose label names it and can be pressed.
 */
export function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={mergeClassName(styles.checkbox, className)}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className={styles.indicator}
        render={(indicatorProps, state) => (
          <span {...indicatorProps}>
            {state.indeterminate ? (
              <Mixed size={10} strokeWidth={3} aria-hidden />
            ) : (
              <Check size={10} strokeWidth={3} aria-hidden />
            )}
          </span>
        )}
      />
    </CheckboxPrimitive.Root>
  );
}
