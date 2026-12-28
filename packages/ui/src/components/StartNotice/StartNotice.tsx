import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
import styles from "./StartNotice.module.css";

export interface StartFactAction {
  /** on the button: "Copy them" */
  label: string;
  /** the button's full name, with what it acts on: "Copy .env and .env.local" */
  name?: string;
  onPress: () => void;
  /** no outline, for one that only looks: "View on GitHub" */
  quiet?: boolean;
}

export interface StartFact {
  id: string;
  /** what is true: "3 uncommitted changes in your folder are not included" */
  title: string;
  /** what it means, or what to do */
  detail: ReactNode;
  /** two at most. The second is outlined */
  actions?: readonly StartFactAction[];
}

export interface StartNoticeProps extends Omit<ComponentProps<"div">, "children"> {
  /** two at most, uncommitted changes first. With none, nothing is drawn */
  facts: readonly StartFact[];
}

/**
 * One quiet card under the message box on Home, for a fact about the person's own files that
 * they would want to know before they press Send. It has no icon, colour or primary button,
 * because Send is the primary, and it never stands in Send's way: sending without an answer is
 * an answer. It is read out politely once, and focus stays in the message box.
 */
export function StartNotice({ facts, className, ...props }: StartNoticeProps) {
  const shown = facts.slice(0, 2);
  const titles = shown.map((fact) => fact.title).join(". ");
  const [announcement, setAnnouncement] = useState("");
  // a live region is only read when it changes, so the words go in after it is on the page
  useEffect(() => setAnnouncement(titles), [titles]);

  return (
    <>
      <span aria-live="polite" className={styles.srOnly}>
        {announcement}
      </span>
      {shown.length > 0 && (
        <Card
          role="group"
          aria-label="Before you start"
          data-slot="start-notice"
          className={cn(styles.notice, className)}
          {...props}
        >
          {shown.map((fact) => (
            <div key={fact.id} className={styles.fact}>
              <p className={styles.text}>
                <span className={styles.title}>{fact.title}</span>
                <span className={styles.detail}>{fact.detail}</span>
              </p>
              {fact.actions?.slice(0, 2).map((action, index, all) => (
                <Button
                  key={action.label}
                  size="sm"
                  variant={
                    action.quiet === true || (all.length === 2 && index === 0) ? "ghost" : "outline"
                  }
                  {...(action.name === undefined ? {} : { "aria-label": action.name })}
                  onClick={action.onPress}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
