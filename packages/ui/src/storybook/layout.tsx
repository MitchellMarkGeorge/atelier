// Layout for stories only: a row and a column on the spacing tokens. Not part of the package.
import type { ReactNode } from "react";
import styles from "./layout.module.css";

export function Row({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

export function Column({ children, width }: { children: ReactNode; width?: "field" }) {
  return (
    <div className={styles.column} data-width={width}>
      {children}
    </div>
  );
}
