import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { useFormatKeys } from "../../lib/platform.tsx";
import styles from "./Kbd.module.css";

export type KbdProps = ComponentProps<"kbd">;

/**
 * A keyboard shortcut, beside the thing it triggers: `<Kbd>⌘K</Kbd>`. Write keys as on the Mac;
 * a text child reads "Ctrl+K" on Linux. A hint only: every shortcut also has a visible control.
 */
export function Kbd({ className, children, ...props }: KbdProps) {
  const formatKeys = useFormatKeys();
  return (
    <kbd data-slot="kbd" className={cn(styles.kbd, className)} {...props}>
      {typeof children === "string" ? formatKeys(children) : children}
    </kbd>
  );
}
