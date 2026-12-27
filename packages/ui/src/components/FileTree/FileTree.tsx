import { useEffect, useRef, type ComponentProps } from "react";
import type { FileTreeRowDecoration } from "@pierre/trees";
import { FileTree as TreePrimitive, useFileTree } from "@pierre/trees/react";
import { cn } from "../../lib/cn.ts";
import styles from "./FileTree.module.css";

export interface FileChange {
  /** a file, or a folder (ending in "/") for the sum of what is inside it */
  path: string;
  status: "new" | "modified" | "deleted";
  added?: number;
  removed?: number;
}

export interface FileTreeProps extends Omit<ComponentProps<"div">, "children" | "onSelect"> {
  /** every file's path from the repository's root. An empty folder ends in "/" */
  paths: readonly string[];
  /** the tree's name: "Changed files", "Files" */
  label: string;
  /** what changed in the session. Each row shows its `+N −M`, or "New" */
  changes?: readonly FileChange[];
  /** the path of the file that is open */
  selected?: string;
  onSelect?: (path: string) => void;
  /** the folders that start open, or "open" for all of them */
  defaultExpanded?: readonly string[] | "open";
  /** the path of the file the agent is in now */
  editing?: string;
  /** the runner is offline: the tree stays as last seen, and says so */
  stale?: boolean;
  /** folders (ending in "/") whose contents are read from the runner when they open */
  unloaded?: readonly string[];
  /** reads a folder's direct children from the runner, as full paths */
  loadChildren?: (directory: string) => Promise<readonly string[]>;
}

// What the tree draws inside its own shadow root, where the package's stylesheet cannot be
// reached by a CSS Module. The tokens still apply there: custom properties cross the boundary.
const TREE_CSS = `
  /* a deleted file's name is struck through; its stats are not */
  [data-deleted] [data-item-section="content"] > [data-truncate-container] {
    color: var(--muted-foreground);
    text-decoration: line-through;
  }
  [data-item-section="content"] { flex: 1 1 auto; }
  [data-item-section="decoration"] {
    flex: 0 0 auto;
    margin-left: auto;
    font: var(--type-caption);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  [data-item-type="file"] [data-item-section="content"] { font: var(--type-code-sm); }
  /* a folder being read shows a spinner; the word is in the row's name */
  [data-item-section="load-label"] { display: none; }
  [data-item-load-state="loading"]::after {
    content: "";
    flex: none;
    width: 10px;
    height: 10px;
    border: 1.5px solid var(--muted-foreground);
    border-right-color: transparent;
    border-radius: 50%;
    animation: file-tree-spin 1s linear infinite;
  }
  @keyframes file-tree-spin { to { rotate: 360deg; } }
  @media (prefers-reduced-motion: reduce) {
    [data-item-load-state="loading"]::after { animation: none; }
  }
`;

function decorationOf(
  change: FileChange | undefined,
  editing: boolean,
): FileTreeRowDecoration | null {
  const parts: { text: string; color?: string }[] = [];
  const words: string[] = [];
  if (editing) {
    parts.push({ text: "●", color: "var(--working)" });
    words.push("The agent is editing this file");
  }
  if (change?.status === "new") {
    parts.push({ text: "New", color: "var(--success)" });
    words.push("new file");
  } else if (change) {
    if (change.status === "deleted") words.push("deleted");
    if (change.added !== undefined) {
      parts.push({ text: `+${change.added}`, color: "var(--diff-add)" });
      words.push(`${change.added} added`);
    }
    if (change.removed !== undefined) {
      parts.push({ text: `−${change.removed}`, color: "var(--diff-remove)" });
      words.push(`${change.removed} removed`);
    }
  }
  if (parts.length === 0) return null;
  // the tree lays parts out as flex items, which would swallow a plain space between them
  const spaced = parts.flatMap((part, index) =>
    index === 0 ? [part] : [{ text: "\u00A0" }, part],
  );
  return { text: parts.map((part) => part.text).join(" "), title: words.join(", "), parts: spaced };
}

/**
 * The files of the session's working tree, or only the ones that changed. A changed file shows
 * `+N −M`, a new one "New", and a deleted one is struck through. Folders with one child folder
 * collapse into a single row ("src/cart"). The tree itself is `@pierre/trees`: it draws only
 * the rows in view, so a whole repository stays fast, and arrow keys follow the tree pattern.
 * Give it a height; it scrolls inside it.
 */
export function FileTree({
  paths,
  label,
  changes,
  selected,
  onSelect,
  defaultExpanded,
  editing,
  stale = false,
  unloaded,
  loadChildren,
  className,
  ...props
}: FileTreeProps) {
  // the tree keeps the callbacks it is first given, so they read what changes through a ref
  const live = useRef({ changes, editing, onSelect, selected });
  live.current = { changes, editing, onSelect, selected };

  const { model } = useFileTree({
    paths,
    flattenEmptyDirectories: true,
    density: "compact",
    icons: "minimal",
    ...(defaultExpanded === "open"
      ? { initialExpansion: "open" as const }
      : { initialExpandedPaths: defaultExpanded ?? [] }),
    ...(selected === undefined ? {} : { initialSelectedPaths: [selected] }),
    ...(unloaded ? { unloadedDirectories: unloaded } : {}),
    unsafeCSS: TREE_CSS,
    getRowAttributes: (row) =>
      live.current.changes?.some(
        (change) => change.path === row.path && change.status === "deleted",
      )
        ? { "data-deleted": "" }
        : undefined,
    renderRowDecoration: ({ row }) =>
      decorationOf(
        live.current.changes?.find((change) => change.path === row.path),
        row.path === live.current.editing,
      ),
    onSelectionChange: (selection) => {
      const path = selection.at(-1);
      if (path === undefined || path.endsWith("/") || path === live.current.selected) return;
      live.current.onSelect?.(path);
    },
  });

  const first = useRef(true);
  useEffect(() => {
    if (first.current) return;
    model.resetPaths(paths);
  }, [model, paths]);
  useEffect(() => {
    if (first.current) return;
    model.render({});
  }, [model, changes, editing]);
  useEffect(() => {
    if (first.current) return;
    if (selected === undefined) model.restoreSelection([], null);
    else model.getItem(selected)?.select();
  }, [model, selected]);
  useEffect(() => {
    first.current = false;
  }, []);

  useEffect(() => {
    if (!loadChildren) return undefined;
    const connection = model.loadOnExpand(async (directory) => ({
      paths: [...(await loadChildren(directory))],
    }));
    return () => connection.dispose();
  }, [model, loadChildren]);

  return (
    <div
      data-slot="file-tree"
      data-stale={stale || undefined}
      className={cn(styles.root, className)}
      {...props}
    >
      {stale && (
        <p className={styles.stale}>The runner is offline. This is the tree as last seen.</p>
      )}
      {/* the tree inside takes no name of its own, so the group around it carries one */}
      <TreePrimitive model={model} role="group" aria-label={label} className={styles.tree} />
    </div>
  );
}
