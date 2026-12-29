import type { ReactNode } from "react";
import { Button } from "../Button/index.ts";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import { Expand, type IconComponent } from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./StatusPill.module.css";

export interface StatusPillProps {
  /** what it is about, before the dot: a pull request, or a lock on what only you see */
  icon?: IconComponent;
  dot?: StatusDotState;
  /** where things stand: "Jonas wants changes" */
  words: string;
  /** and one thing more: "4 open". It goes first when the strip runs short */
  more?: string | undefined;
  /** what the pill is, for a screen reader: "Review", "Pull requests" */
  label: string;
  /** what it opens, as menu items */
  children: ReactNode;
}

/** Where something stands, in the strip of the conversation, with a menu of what can be done. */
export function StatusPill({ icon, dot, words, more, label, children }: StatusPillProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className={styles.pill} data-slot="status-pill" />
        }
      >
        {icon && <Icon icon={icon} />}
        {dot && <StatusDot state={dot} />}
        <span className={styles.srOnly}>{label}: </span>
        <span className={styles.words}>{words}</span>
        {more !== undefined && <span className={styles.more}>{more}</span>}
        <Icon icon={Expand} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={styles.menu}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
