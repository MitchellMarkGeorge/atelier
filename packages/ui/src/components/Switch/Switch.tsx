import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./Switch.module.css";

/**
 * A setting that takes effect at once, with no Save button. Never for something that needs
 * confirming or costs money to turn on: that is a button and a dialog. In a settings row the
 * label is on the left and the switch on the right, and the label names it.
 */
export function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={mergeClassName(styles.switch, className)}
      {...props}
    >
      <SwitchPrimitive.Thumb data-slot="switch-thumb" className={styles.thumb} />
    </SwitchPrimitive.Root>
  );
}
