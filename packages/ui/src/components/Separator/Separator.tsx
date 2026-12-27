import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./Separator.module.css";

/**
 * A 1px line in `border`, between regions and between the parts of a row. Inside the thread
 * prefer space to lines.
 */
export function Separator({
  className,
  orientation = "horizontal",
  ...props
}: SeparatorPrimitive.Props) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={mergeClassName(styles.separator, className)}
      {...props}
    />
  );
}
