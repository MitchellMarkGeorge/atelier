import { cn } from "../../lib/cn.ts";
import styles from "./Avatar.module.css";

export interface AvatarProps {
  /** the person's name, in full. Its initials are drawn, and it is the avatar's name */
  name: string;
  /** the person's place in the session, which picks one of six colours. Left out, it is grey */
  presence?: 1 | 2 | 3 | 4 | 5 | 6;
  size?: "sm" | "default" | "lg";
  /** the name is written beside it, so a screen reader should not hear it twice */
  decorative?: boolean;
  className?: string;
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return (
    (words[0]?.[0] ?? "") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
}

/**
 * A person, as a circle with their initials. People are circles and agents are squares. The
 * colour appears only here: a person's name is always written in ink.
 */
export function Avatar({
  name,
  presence,
  size = "default",
  decorative = false,
  className,
}: AvatarProps) {
  return (
    <span
      data-slot="avatar"
      data-size={size}
      data-presence={presence}
      className={cn(styles.avatar, className)}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
    >
      {initials(name)}
    </span>
  );
}
