import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { ILLUSTRATIONS, type EmptyIllustration } from "./illustrations.tsx";
import styles from "./EmptyState.module.css";

export interface EmptyStateProps {
  /** what is missing. Left out in a sidebar or a menu, where the sentence is enough */
  illustration?: EmptyIllustration;
  /**
   * the green check on `inbox`, `clear` and `report`, which means handled or nothing wrong, and
   * the red dot on `offline`, which means the connection is lost. Turn it off when that is not
   * so: the list is only new, something is still running, or nothing is in the cloud by choice
   */
  mark?: boolean;
  /** one line, with no exclamation mark */
  title: string;
  /** one sentence: what will fill it, or what to do */
  children?: ReactNode;
  /** usually one outline button. A ghost button beside it when there are two real ways on */
  actions?: ReactNode;
  /** `page` in a page or a pane, `panel` in a small panel */
  size?: "page" | "panel";
  className?: string;
}

/**
 * What a place shows when there is nothing in it yet, centred where the content will be. There
 * are four kinds, and they do not share words: new (what will fill it), one thing to do (with
 * its button), handled (said plainly, with no button), and hidden by a filter (with a button
 * that takes the filter away). An agent that finds nothing is not an approval, so it is never
 * worded as one.
 */
export function EmptyState({
  illustration,
  mark = true,
  title,
  children,
  actions,
  size = "page",
  className,
}: EmptyStateProps) {
  return (
    <div data-slot="empty-state" data-size={size} className={cn(styles.empty, className)}>
      {illustration !== undefined && (
        <svg aria-hidden viewBox="0 0 200 120" className={styles.art}>
          {ILLUSTRATIONS[illustration](mark)}
        </svg>
      )}
      <p className={styles.title}>{title}</p>
      {children !== undefined && <p className={styles.words}>{children}</p>}
      {actions !== undefined && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
