import type { ReactNode } from "react";
import { Icon } from "../Icon/index.ts";
import { Check, Close, type IconComponent } from "../Icon/icons.ts";
import styles from "./Dialog.module.css";

export interface DialogFact {
  /**
   * `goes`: it is taken away. `stays`: it is not. Left out, it is only something to know, with
   * an icon for what it is about
   */
  kind?: "goes" | "stays";
  icon?: IconComponent;
  /** "2 shared sessions are deleted from Atelier’s servers. The people in them lose access." */
  text: ReactNode;
}

/** What a question will change and what it will not, one line for each, before its buttons. */
export function DialogFacts({ facts }: { facts: readonly DialogFact[] }) {
  return (
    <ul data-slot="dialog-facts" className={styles.facts}>
      {facts.map((fact, index) => {
        const icon = fact.icon ?? (fact.kind === "goes" ? Close : Check);
        return (
          // the lines are fixed while the dialog is open
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index} data-kind={fact.kind} className={styles.fact}>
            <Icon icon={icon} />
            <span>{fact.text}</span>
          </li>
        );
      })}
    </ul>
  );
}
