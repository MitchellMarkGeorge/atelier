import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./RadioGroup.module.css";

/**
 * Chooses exactly one of a few options that each need a sentence of explanation. Arrow keys
 * move and select. In a `Field`, draw it as the `FieldSet`
 * (`<FieldSet render={<RadioGroup />}>`) so the `FieldLegend` names it, with each item in a
 * `FieldItem` beside its label and description. If the options are single words, use a `ToggleGroup`.
 */
export function RadioGroup<Value>({ className, ...props }: RadioGroupPrimitive.Props<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={mergeClassName(styles.group, className)}
      {...props}
    />
  );
}

export function RadioGroupItem<Value>({ className, ...props }: RadioPrimitive.Root.Props<Value>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={mergeClassName(styles.item, className)}
      {...props}
    >
      <RadioPrimitive.Indicator data-slot="radio-group-indicator" className={styles.indicator} />
    </RadioPrimitive.Root>
  );
}
