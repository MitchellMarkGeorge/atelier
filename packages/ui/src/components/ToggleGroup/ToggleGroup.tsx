import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./ToggleGroup.module.css";

/**
 * A segmented control for choosing one of two to four views of the same content. One is always
 * chosen, and arrow keys move the choice. Give the group a name with `aria-label`.
 *
 * The parts are named as shadcn/ui's toggle-group. Underneath it is a radio group, not a set of
 * toggles, because exactly one segment is on.
 */
export function ToggleGroup<Value>({ className, ...props }: RadioGroupPrimitive.Props<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="toggle-group"
      className={mergeClassName(styles.group, className)}
      {...props}
    />
  );
}

/** One segment: a word, or an icon with an `aria-label`. */
export function ToggleGroupItem<Value>({ className, ...props }: RadioPrimitive.Root.Props<Value>) {
  return (
    <RadioPrimitive.Root
      data-slot="toggle-group-item"
      className={mergeClassName(styles.item, className)}
      {...props}
    />
  );
}
