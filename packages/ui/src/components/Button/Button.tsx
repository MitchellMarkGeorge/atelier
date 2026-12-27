import type { ReactNode } from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { mergeClassName } from "../../lib/cn.ts";
import { renderIcon, type IconSize, type IconSource } from "../Icon/index.ts";
import { Busy } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Tooltip } from "../Tooltip/index.ts";
import styles from "./Button.module.css";

export const buttonVariants = cva(styles.button, {
  variants: {
    /**
     * `primary` is the one main action of a view. Everything else is `outline` or `ghost`,
     * with `secondary` for a quiet filled button. `destructive` is for rolling back and removing
     * a person, and `link` is text alone. There are no other colours: approval, success and
     * warning belong to whatever the button sits in.
     */
    variant: {
      primary: styles.primary,
      outline: styles.outline,
      secondary: styles.secondary,
      ghost: styles.ghost,
      destructive: styles.destructive,
      link: styles.link,
    },
    /** `lg` 32px (Home and dialogs only), `default` 30px, `sm` 26px (inside rows and toolbars) */
    size: {
      lg: styles.sizeLg,
      default: undefined,
      sm: styles.sizeSm,
    },
  },
  defaultVariants: { variant: "outline", size: "default" },
});

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

const ICON_SIZE: Record<ButtonSize, IconSize> = { lg: 16, default: 16, sm: 14 };

export interface ButtonProps extends BaseButton.Props, VariantProps<typeof buttonVariants> {
  /** before the label: an icon from `icons`, or a node */
  icon?: IconSource;
  /**
   * The button's work is under way: a spinner takes the icon's place, and the button cannot be
   * pressed but keeps its place in the tab order. Change the label to say what is happening
   * ("Opening pull request").
   */
  busy?: boolean;
  /** the button's shortcut, after its label. Written as on the Mac */
  keys?: string;
}

/**
 * Every action in the app. Use `render` to draw it as another element
 * (`<Button render={<a href="…" />} nativeButton={false}>`).
 */
export function Button({
  variant,
  size,
  icon,
  busy = false,
  keys,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const iconSize = ICON_SIZE[size ?? "default"];
  return (
    <BaseButton
      data-slot="button"
      data-variant={variant ?? "outline"}
      data-size={size ?? "default"}
      disabled={disabled === true || busy}
      focusableWhenDisabled={busy}
      aria-busy={busy || undefined}
      className={mergeClassName(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {busy ? (
        <span className={styles.spinner}>{renderIcon(Busy, iconSize)}</span>
      ) : (
        renderIcon(icon, iconSize)
      )}
      {children}
      {keys !== undefined && <Kbd className={styles.keys}>{keys}</Kbd>}
    </BaseButton>
  );
}

export const iconButtonVariants = cva([styles.button, styles.iconOnly], {
  variants: {
    variant: {
      primary: styles.primary,
      outline: styles.outline,
      secondary: styles.secondary,
      ghost: styles.ghost,
      destructive: styles.destructive,
    },
    /** squares of 32px (Send and Stop), 30px and 26px */
    size: {
      lg: styles.sizeLg,
      default: undefined,
      sm: styles.sizeSm,
    },
  },
  defaultVariants: { variant: "ghost", size: "default" },
});

export interface IconButtonProps
  extends
    Omit<BaseButton.Props, "children" | "aria-label">,
    VariantProps<typeof iconButtonVariants> {
  icon: IconSource;
  /** the button's name: its accessible name, and what its tooltip says */
  label: string;
  /** the button's shortcut, shown in its tooltip. Written as on the Mac */
  keys?: string;
  /** more than the name, for the tooltip alone ("Waiting for Sam to approve a push") */
  tooltip?: ReactNode;
  busy?: boolean;
}

/** A square button with only an icon. It always has a name, which its tooltip shows. */
export function IconButton({
  variant,
  size,
  icon,
  label,
  keys,
  tooltip,
  busy = false,
  disabled,
  className,
  ...props
}: IconButtonProps) {
  const iconSize = ICON_SIZE[size ?? "default"];
  return (
    <Tooltip content={tooltip ?? label} {...(keys === undefined ? {} : { keys })}>
      <BaseButton
        data-slot="icon-button"
        data-variant={variant ?? "ghost"}
        data-size={size ?? "default"}
        aria-label={label}
        disabled={disabled === true || busy}
        focusableWhenDisabled={busy}
        aria-busy={busy || undefined}
        className={mergeClassName(iconButtonVariants({ variant, size }), className)}
        {...props}
      >
        {busy ? (
          <span className={styles.spinner}>{renderIcon(Busy, iconSize)}</span>
        ) : (
          renderIcon(icon, iconSize)
        )}
      </BaseButton>
    </Tooltip>
  );
}
