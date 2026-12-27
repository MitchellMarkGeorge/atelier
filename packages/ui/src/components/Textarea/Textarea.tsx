import type { ComponentProps } from "react";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import { cn } from "../../lib/cn.ts";
import styles from "./Textarea.module.css";

/**
 * Several lines of plain text: the brief, a comment, a rollback note. It starts at three lines
 * and grows with what is written up to eight, then scrolls. Put it in a `Field`.
 */
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <FieldPrimitive.Control
      data-slot="textarea"
      render={<textarea rows={3} {...props} />}
      className={cn(styles.textarea, className)}
    />
  );
}

export interface TextareaCountProps extends Omit<ComponentProps<"p">, "children"> {
  /** how many characters are written */
  count: number;
  /** the most that may be written. Show a count only when there is a limit */
  limit: number;
}

/**
 * "52 / 280" under a textarea that has a limit. It is read out twice only: when nine tenths of
 * the limit is used, and at the limit.
 */
export function TextareaCount({ count, limit, className, ...props }: TextareaCountProps) {
  const left = limit - count;
  let announcement = "";
  if (left <= 0) announcement = `Limit of ${limit} characters reached.`;
  else if (count >= limit * 0.9) announcement = `${left} characters left.`;
  return (
    <p data-slot="textarea-count" className={cn(styles.count, className)} {...props}>
      <span aria-hidden>
        {count} / {limit}
      </span>
      <span role="status" className={styles.announcement}>
        {announcement}
      </span>
    </p>
  );
}
