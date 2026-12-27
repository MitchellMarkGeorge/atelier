import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { useFormatKeys } from "../../lib/platform.tsx";
import styles from "./Kbd.module.css";

/**
 * A keyboard shortcut, beside the thing it triggers: `<Kbd>⌘K</Kbd>`. Write keys as on the Mac;
 * a text child reads "Ctrl+K" on Linux. A hint only: every shortcut also has a visible control.
 */
export function Kbd({ className, children, ...props }: ComponentProps<"kbd">) {
  const formatKeys = useFormatKeys();
  return (
    <kbd data-slot="kbd" className={cn(styles.kbd, className)} {...props}>
      {typeof children === "string" ? formatKeys(children) : children}
    </kbd>
  );
}

/** Keys pressed one after another, 4px apart: `<KbdGroup><Kbd>G</Kbd><Kbd>T</Kbd></KbdGroup>`. */
export function KbdGroup({ className, ...props }: ComponentProps<"kbd">) {
  return <kbd data-slot="kbd-group" className={cn(styles.group, className)} {...props} />;
}
