import type { ReactNode } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Busy, type IconComponent } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Tooltip, TooltipContent, TooltipTrigger } from "../Tooltip/index.ts";
import styles from "./Button.module.css";

export const buttonVariants = cva(styles.button, {
  variants: {
    /**
     * `default` is the primary button, the one main action of a view. Everything else is
     * `outline` or `ghost`, with `secondary` for a quiet filled button. `destructive` is for
     * rolling back and removing a person, and `link` is text alone. There are no other colours:
     * approval, success and warning belong to whatever the button sits in.
     */
    variant: {
      default: styles.default,
      outline: styles.outline,
      secondary: styles.secondary,
      ghost: styles.ghost,
      destructive: styles.destructive,
      link: styles.link,
    },
    /**
     * `lg` 32px (Home and dialogs only), `default` 30px, `sm` 26px (inside rows and toolbars).
     * `icon-lg`, `icon` and `icon-sm` are squares of the same heights; Send and Stop are `icon-lg`.
     */
    size: {
      default: undefined,
      sm: styles.sizeSm,
      lg: styles.sizeLg,
      icon: styles.sizeIcon,
      "icon-sm": styles.sizeIconSm,
      "icon-lg": styles.sizeIconLg,
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

export interface ButtonProps extends ButtonPrimitive.Props, VariantProps<typeof buttonVariants> {
  /**
   * The button's work is under way: a spinner takes the leading icon's place, and the button
   * cannot be pressed but keeps its place in the tab order. Change the label to say what is
   * happening ("Opening pull request").
   */
  busy?: boolean;
}

/**
 * Every action in the app. An icon goes before the label as a child
 * (`<Button><Icon icon={Check} />Approve once</Button>`), and so does a shortcut after it
 * (`<Kbd>⌘N</Kbd>`). Use `render` to draw it as another element
 * (`<Button render={<a href="…" />} nativeButton={false}>`).
 */
export function Button({
  className,
  variant = "default",
  size = "default",
  busy = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      disabled={disabled === true || busy}
      focusableWhenDisabled={busy}
      aria-busy={busy || undefined}
      className={mergeClassName(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {busy && (
        <span className={styles.spinner}>
          <Icon icon={Busy} />
        </span>
      )}
      {children}
    </ButtonPrimitive>
  );
}

const ICON_SIZE = { lg: "icon-lg", default: "icon", sm: "icon-sm" } as const;

export interface IconButtonProps extends Omit<ButtonProps, "children" | "aria-label" | "size"> {
  icon: IconComponent;
  /** the button's name: its accessible name, and what its tooltip says */
  label: string;
  /** the button's shortcut, shown in its tooltip. Written as on the Mac */
  keys?: string;
  /** more than the name, for the tooltip alone ("Waiting for Sam to approve a push") */
  tooltip?: ReactNode;
  size?: keyof typeof ICON_SIZE;
}

/**
 * A square button with only an icon. It always has a name, which its tooltip shows: this is
 * a `Button` of an icon size inside a `Tooltip`, put together once.
 */
export function IconButton({
  icon,
  label,
  keys,
  tooltip,
  variant = "ghost",
  size = "default",
  ...props
}: IconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button variant={variant} size={ICON_SIZE[size]} aria-label={label} {...props}>
            <Icon icon={icon} />
          </Button>
        }
      />
      <TooltipContent>
        {tooltip ?? label}
        {keys !== undefined && <Kbd>{keys}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}
