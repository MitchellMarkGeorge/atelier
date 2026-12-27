import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import styles from "./Table.module.css";

/**
 * Rows of the same kind of thing compared across a few columns: usage by person, people and
 * trust, keys, runners. At most five columns. It scrolls sideways inside its own box when the
 * window is too narrow. Never for layout.
 */
export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className={styles.container}>
      <table data-slot="table" className={cn(styles.table, className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn(styles.header, className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn(styles.body, className)} {...props} />;
}

/** A row. `aria-selected` marks the chosen one, on half-strength `muted`. */
export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr data-slot="table-row" className={cn(styles.row, className)} {...props} />;
}

/** `number`: right-aligned, in the code face, so figures line up. */
export type TableAlign = "start" | "end" | "number";

const ALIGN: Record<TableAlign, string | undefined> = {
  start: undefined,
  end: styles.end,
  number: styles.number,
};

/** A column's heading. It is a `th` with `scope="col"`. */
export function TableHead({
  className,
  align = "start",
  scope = "col",
  ...props
}: Omit<ComponentProps<"th">, "align"> & { align?: TableAlign }) {
  return (
    <th
      data-slot="table-head"
      scope={scope}
      className={cn(styles.head, ALIGN[align], className)}
      {...props}
    />
  );
}

export function TableCell({
  className,
  align = "start",
  ...props
}: Omit<ComponentProps<"td">, "align"> & { align?: TableAlign }) {
  return (
    <td data-slot="table-cell" className={cn(styles.cell, ALIGN[align], className)} {...props} />
  );
}

/** What the table shows, for people who cannot see it. Read out, not shown. */
export function TableCaption({ className, ...props }: ComponentProps<"caption">) {
  return <caption data-slot="table-caption" className={cn(styles.caption, className)} {...props} />;
}

/** One row across every column that says what will appear here, when there is nothing yet. */
export function TableEmpty({
  columns,
  className,
  children,
  ...props
}: ComponentProps<"td"> & { columns: number }) {
  return (
    <tr data-slot="table-empty">
      <td colSpan={columns} className={cn(styles.cell, styles.empty, className)} {...props}>
        {children}
      </td>
    </tr>
  );
}
