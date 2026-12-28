import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Mark } from "../Mark/index.ts";
import styles from "./Home.module.css";

export interface HomeProps extends Omit<ComponentProps<"main">, "children"> {
  /** the strip, empty and with no hairline: a `TopBar`. It is there to move the window */
  header?: ReactNode;
  /** short: "Start with what you want made" */
  heading: string;
  /** the message box on its tray: a `PromptComposerTray` */
  children: ReactNode;
  /** a `StartNotice`, 12px under the tray */
  notice?: ReactNode;
}

/**
 * Where a session starts: one message box, centred in one pane, under Atelier's mark and a short
 * heading. The rest of the page stays empty: one decision, one field.
 */
export function Home({ header, heading, children, notice, className, ...props }: HomeProps) {
  return (
    <main data-slot="home" className={cn(styles.pane, className)} {...props}>
      {header}
      <div className={styles.page}>
        <div className={styles.column}>
          <div className={styles.head}>
            <Mark size={32} />
            <h1 className={styles.heading}>{heading}</h1>
          </div>
          <div className={styles.start}>
            {children}
            {notice}
          </div>
        </div>
      </div>
    </main>
  );
}
