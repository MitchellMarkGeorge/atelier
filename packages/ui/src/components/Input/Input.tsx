import { Input as InputPrimitive } from "@base-ui/react/input";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./Input.module.css";

/**
 * A single line of text: names, emails, search, keys. Put it in a `Field`, which gives it its
 * visible label and links its description and error to it.
 */
export function Input({ className, ...props }: InputPrimitive.Props) {
  return (
    <InputPrimitive
      data-slot="input"
      className={mergeClassName(styles.input, className)}
      {...props}
    />
  );
}
