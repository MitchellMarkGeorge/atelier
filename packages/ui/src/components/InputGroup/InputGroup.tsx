import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Button, type ButtonProps } from "../Button/index.ts";
import { Input } from "../Input/index.ts";
import styles from "./InputGroup.module.css";

/**
 * An input with something before or after it inside the same outline:
 *
 *     <InputGroup>
 *       <InputGroupAddon><Icon icon={Search} /></InputGroupAddon>
 *       <InputGroupInput placeholder="Search" />
 *       <InputGroupAddon align="inline-end"><Kbd>⌘K</Kbd></InputGroupAddon>
 *     </InputGroup>
 */
export function InputGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="input-group" role="group" className={cn(styles.group, className)} {...props} />
  );
}

const inputGroupAddonVariants = cva(styles.addon, {
  variants: {
    /** before the text, or after it */
    align: {
      "inline-start": styles.inlineStart,
      "inline-end": styles.inlineEnd,
    },
  },
  defaultVariants: { align: "inline-start" },
});

/** An icon, a few characters, a shortcut or buttons. A press on it puts focus in the input. */
export function InputGroupAddon({
  className,
  align = "inline-start",
  onClick,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    // a pointer shortcut to the input; the keyboard reaches the input itself
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(event) => {
        onClick?.(event);
        if (event.target instanceof Element && event.target.closest("button")) return;
        event.currentTarget.parentElement?.querySelector("input")?.focus();
      }}
      {...props}
    />
  );
}

/** A button inside the outline: ghost, and a 24px square when it holds only an icon. */
export function InputGroupButton({
  className,
  type = "button",
  variant = "ghost",
  size = "icon-sm",
  ...props
}: ButtonProps) {
  return (
    <Button
      type={type}
      variant={variant}
      size={size}
      className={mergeClassName(styles.button, className)}
      {...props}
    />
  );
}

export function InputGroupText({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn(styles.text, className)} {...props} />;
}

/** The group's input. The group draws the outline, so this one has none. */
export function InputGroupInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="input-group-control"
      className={mergeClassName(styles.control, className)}
      {...props}
    />
  );
}
