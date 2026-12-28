// Layout for stories only: a row and a column on the spacing tokens. Not part of the package.
import type { ReactNode } from "react";
import styles from "./layout.module.css";

export function Row({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

export function Column({
  children,
  width,
}: {
  children: ReactNode;
  width?: "field" | "card" | "wide";
}) {
  return (
    <div className={styles.column} data-width={width}>
      {children}
    </div>
  );
}

/** Room for a story whose subject opens over the page: a dialog, a sheet, a menu, a toast. */
export function Stage({ children }: { children: ReactNode }) {
  return <div className={styles.stage}>{children}</div>;
}

/** A sheet to show a strip or a pane in: `background`, a `border` outline and `radius-xl`. */
export function Frame({ children }: { children: ReactNode }) {
  return <div className={styles.frame}>{children}</div>;
}
