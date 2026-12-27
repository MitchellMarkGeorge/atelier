import type { ComponentProps } from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { useFormatKeys } from "../../lib/platform.tsx";
import { Icon } from "../Icon/index.ts";
import { Check, Submenu } from "../Icon/icons.ts";
import styles from "./DropdownMenu.module.css";

/** The surface and rows of a menu, for the other lists that look like one (Command). */
export { styles as menuStyles };

/**
 * A list of actions on one object, opened from a button. Arrow keys move, typing jumps, Enter
 * runs an item, and Esc closes it and returns focus.
 */
export function DropdownMenu(props: MenuPrimitive.Root.Props) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

export function DropdownMenuTrigger(props: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}

export type DropdownMenuContentProps = MenuPrimitive.Popup.Props &
  Pick<MenuPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">;

export function DropdownMenuContent({
  className,
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  ...props
}: DropdownMenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className={styles.positioner}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          className={mergeClassName(styles.content, className)}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

export function DropdownMenuGroup({ className, ...props }: MenuPrimitive.Group.Props) {
  return (
    <MenuPrimitive.Group
      data-slot="dropdown-menu-group"
      className={mergeClassName(styles.group, className)}
      {...props}
    />
  );
}

/** A small label over a group. */
export function DropdownMenuLabel({ className, ...props }: MenuPrimitive.GroupLabel.Props) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      className={mergeClassName(styles.label, className)}
      {...props}
    />
  );
}

export const menuItemVariants = cva(styles.item, {
  variants: {
    /** `destructive` is always the last item, behind a separator */
    variant: {
      default: undefined,
      destructive: styles.destructive,
    },
  },
  defaultVariants: { variant: "default" },
});

/**
 * One action: an optional icon, its label, then a `DropdownMenuShortcut`. A disabled item
 * stays reachable by keyboard, so the reason at its right can be read.
 */
export function DropdownMenuItem({
  className,
  variant = "default",
  ...props
}: MenuPrimitive.Item.Props & VariantProps<typeof menuItemVariants>) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={mergeClassName(menuItemVariants({ variant }), className)}
      {...props}
    />
  );
}

export function DropdownMenuSub(props: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />;
}

/** An item that opens a submenu, on Arrow Right or a press. */
export function DropdownMenuSubTrigger({
  className,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      className={mergeClassName(styles.item, className)}
      {...props}
    >
      {children}
      <span className={styles.trailing}>
        <Icon icon={Submenu} />
      </span>
    </MenuPrimitive.SubmenuTrigger>
  );
}

export function DropdownMenuSubContent({
  align = "start",
  alignOffset = -5,
  side = "right",
  sideOffset = 0,
  ...props
}: DropdownMenuContentProps) {
  return (
    <DropdownMenuContent
      data-slot="dropdown-menu-sub-content"
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  );
}

/** An item that is on or off. Its check is at the right. */
export function DropdownMenuCheckboxItem({
  className,
  children,
  ...props
}: MenuPrimitive.CheckboxItem.Props) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={mergeClassName(styles.item, className)}
      {...props}
    >
      {children}
      <MenuPrimitive.CheckboxItemIndicator className={styles.trailing}>
        <Icon icon={Check} />
      </MenuPrimitive.CheckboxItemIndicator>
    </MenuPrimitive.CheckboxItem>
  );
}

export function DropdownMenuRadioGroup({ className, ...props }: MenuPrimitive.RadioGroup.Props) {
  return (
    <MenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      className={mergeClassName(styles.group, className)}
      {...props}
    />
  );
}

/** One choice of several. The chosen one has a check at the right. */
export function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={mergeClassName(styles.item, className)}
      {...props}
    >
      {children}
      <MenuPrimitive.RadioItemIndicator className={styles.trailing}>
        <Icon icon={Check} />
      </MenuPrimitive.RadioItemIndicator>
    </MenuPrimitive.RadioItem>
  );
}

/** The hairline between groups. */
export function DropdownMenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={mergeClassName(styles.separator, className)}
      {...props}
    />
  );
}

/**
 * At the right of an item: its shortcut, written as on the Mac, or a few quiet words such as
 * the reason an item is disabled.
 */
export function DropdownMenuShortcut({ className, children, ...props }: ComponentProps<"span">) {
  const formatKeys = useFormatKeys();
  return (
    <span data-slot="dropdown-menu-shortcut" className={cn(styles.shortcut, className)} {...props}>
      {typeof children === "string" ? formatKeys(children) : children}
    </span>
  );
}
