import { cn } from "../../lib/cn.ts";

export interface MarkProps {
  /** 16, 26 or 32px. The mark is drawn on a 16px grid */
  size?: number;
  /** its name. Left out, it is decoration beside the word "Atelier" */
  label?: string;
  className?: string;
}

/** Atelier's mark: two halves that meet round a diamond, the shape of a checkpoint. In ink. */
export function Mark({ size = 16, label, className }: MarkProps) {
  return (
    <svg
      data-slot="mark"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="currentColor"
      className={cn(className)}
      {...(label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      <path d="M7 1a7 7 0 0 0 0 14v-4L4 8l3-3z" />
      <path d="M8 1h7v14H8v-4l3-3-3-3z" />
    </svg>
  );
}
