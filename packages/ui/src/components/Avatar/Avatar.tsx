import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import styles from "./Avatar.module.css";

export interface AvatarProps {
  /** the person's name, in full. Its initials are drawn, and it is the avatar's name */
  name: string;
  /** the person's place in the session, which picks one of six colours. Left out, it is grey */
  presence?: 1 | 2 | 3 | 4 | 5 | 6;
  /** still in the session, but not looking at it: the fill goes and an outline stays */
  away?: boolean;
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
  away = false,
  size = "default",
  decorative = false,
  className,
}: AvatarProps) {
  return (
    <span
      data-slot="avatar"
      data-size={size}
      data-presence={presence}
      data-away={away || undefined}
      className={cn(styles.avatar, className)}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": away ? `${name}, away` : name })}
    >
      {initials(name)}
    </span>
  );
}

export interface AvatarStackPerson {
  name: string;
  presence?: AvatarProps["presence"];
  away?: boolean;
}

export interface AvatarStackProps extends Omit<ComponentProps<"ul">, "children"> {
  /** the people, in the order they joined */
  people: readonly AvatarStackPerson[];
  /** how many are drawn before the rest become "+N" */
  max?: number;
  size?: AvatarProps["size"];
}

/**
 * Who is in the session: overlapping avatars, then "+N" for the rest. It is a list named "In
 * this session", and the count names the people it stands for.
 */
export function AvatarStack({
  people,
  max = 3,
  size = "default",
  className,
  ...props
}: AvatarStackProps) {
  const shown = people.slice(0, max);
  const rest = people.slice(max);
  return (
    <ul
      data-slot="avatar-stack"
      aria-label="In this session"
      className={cn(styles.stack, className)}
      {...props}
    >
      {shown.map((person) => (
        <li key={person.name}>
          <Avatar
            name={person.name}
            size={size}
            away={person.away ?? false}
            {...(person.presence === undefined ? {} : { presence: person.presence })}
          />
        </li>
      ))}
      {rest.length > 0 && (
        <li>
          <span
            role="img"
            aria-label={`and ${rest.map((person) => person.name).join(", ")}`}
            data-size={size}
            className={styles.more}
          >
            +{rest.length}
          </span>
        </li>
      )}
    </ul>
  );
}
