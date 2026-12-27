import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cva, type VariantProps } from "class-variance-authority";
import { mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Choose } from "../Icon/icons.ts";
import styles from "./Select.module.css";

/**
 * Chooses one option from a list of five or more, or wherever a segmented control would not
 * fit. Give it `items` (value and label pairs) so the trigger shows the chosen label. Past
 * twelve options use a `Command`, which can be searched.
 */
export const Select = SelectPrimitive.Root;

export function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={mergeClassName(styles.group, className)}
      {...props}
    />
  );
}

export function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={mergeClassName(styles.value, className)}
      {...props}
    />
  );
}

const selectTriggerVariants = cva(styles.trigger, {
  variants: {
    /**
     * `field`: an input's outline, under a label. `inline`: no outline and 28px tall, for a
     * toolbar, as the repository and branch pickers on Home are.
     */
    variant: {
      field: styles.field,
      inline: styles.inline,
    },
  },
  defaultVariants: { variant: "field" },
});

/** What is pressed to open the list: an optional icon, the value, then a pair of chevrons. */
export function SelectTrigger({
  className,
  variant = "field",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & VariantProps<typeof selectTriggerVariants>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-variant={variant}
      className={mergeClassName(selectTriggerVariants({ variant }), className)}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className={styles.chevrons}>
        <Icon icon={Choose} size={14} />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export type SelectContentProps = SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
  >;

/** The list: a popover under the trigger, at least as wide as it. */
export function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  ...props
}: SelectContentProps) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        className={styles.positioner}
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={mergeClassName(styles.content, className)}
          {...props}
        >
          <SelectPrimitive.List className={styles.list}>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

export function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={mergeClassName(styles.label, className)}
      {...props}
    />
  );
}

export interface SelectItemProps extends SelectPrimitive.Item.Props {
  /** one line after the option's name, in the secondary colour */
  description?: string;
}

/** One option: an optional icon, its name, an optional description, and a check when chosen. */
export function SelectItem({ className, description, children, ...props }: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={mergeClassName(styles.item, className)}
      {...props}
    >
      <SelectPrimitive.ItemText className={styles.itemText}>{children}</SelectPrimitive.ItemText>
      {description !== undefined && <span className={styles.description}>{description}</span>}
      <SelectPrimitive.ItemIndicator className={styles.indicator}>
        <Icon icon={Check} />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

export function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={mergeClassName(styles.separator, className)}
      {...props}
    />
  );
}
