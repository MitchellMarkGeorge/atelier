import { useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { cn } from "../../lib/cn.ts";
import { Badge } from "../Badge/index.ts";
import { Icon } from "../Icon/index.ts";
import { Busy, Directory, DirectoryOpen, Expand, File } from "../Icon/icons.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./FileTree.module.css";

export interface FileChange {
  status: "new" | "modified" | "deleted";
  added?: number;
  removed?: number;
}

export interface FileTreeNode {
  /** the whole path from the repository's root: what selecting it reports */
  path: string;
  name: string;
  /** present on a folder, even when empty or not yet loaded */
  children?: readonly FileTreeNode[];
  /** what changed in the session: on a file, or summed on a folder */
  change?: FileChange;
  /** the folder's contents are being read from the runner */
  loading?: boolean;
}

interface Row {
  node: FileTreeNode;
  level: number;
  parent: string | undefined;
  position: number;
  size: number;
}

// A folder whose only child is a folder becomes one row: "src/cart".
function compact(node: FileTreeNode): FileTreeNode {
  const only = node.children?.length === 1 ? node.children[0] : undefined;
  if (!only?.children) return node;
  return compact({
    ...only,
    name: `${node.name}/${only.name}`,
    ...pick(node.change ?? only.change),
  });
}

function pick(change: FileChange | undefined): { change?: FileChange } {
  return change ? { change } : {};
}

function rowsOf(
  nodes: readonly FileTreeNode[],
  expanded: ReadonlySet<string>,
  level = 1,
  parent?: string,
): Row[] {
  return nodes
    .map(compact)
    .flatMap((node, index, all) => [
      { node, level, parent, position: index + 1, size: all.length },
      ...(node.children && expanded.has(node.path)
        ? rowsOf(node.children, expanded, level + 1, node.path)
        : []),
    ]);
}

function changeWords(change: FileChange): string {
  if (change.status === "new") return "new file";
  const lines = [
    change.added !== undefined && `${change.added} added`,
    change.removed !== undefined && `${change.removed} removed`,
  ].filter(Boolean);
  return [change.status === "deleted" && "deleted", ...lines].filter(Boolean).join(", ");
}

export interface FileTreeProps extends Omit<ComponentProps<"div">, "children" | "onSelect"> {
  nodes: readonly FileTreeNode[];
  /** the tree's name: "Changed files", "Files" */
  label: string;
  /** the path of the file that is open */
  selected?: string;
  onSelect?: (path: string) => void;
  /** the folders that start open */
  defaultExpanded?: readonly string[];
  /** called when a folder opens, so its contents can be read from the runner */
  onExpand?: (path: string) => void;
  /** the path of the file the agent is in now */
  editing?: string;
  /** the runner is offline: the tree stays as last seen, and says so */
  stale?: boolean;
}

/**
 * The files of the session's working tree, or only the ones that changed. A changed file shows
 * `+N −M`, a new one a "New" badge, and a deleted one is struck through. Arrow keys move as
 * in any tree: up and down between rows, right to open or step in, left to close or step out.
 */
export function FileTree({
  nodes,
  label,
  selected,
  onSelect,
  defaultExpanded = [],
  onExpand,
  editing,
  stale = false,
  className,
  ...props
}: FileTreeProps) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(defaultExpanded));
  const [active, setActive] = useState<string>();
  const items = useRef(new Map<string, HTMLElement>());
  const rows = rowsOf(nodes, expanded);
  // one row is in the tab order: the last one focused, else the open file, else the first
  const tabStop =
    rows.find((row) => row.node.path === active)?.node.path ??
    rows.find((row) => row.node.path === selected)?.node.path ??
    rows[0]?.node.path;

  const toggle = (path: string, open: boolean) => {
    const next = new Set(expanded);
    if (open) next.add(path);
    else next.delete(path);
    setExpanded(next);
    if (open) onExpand?.(path);
  };
  const focus = (path: string | undefined) => {
    if (path !== undefined) items.current.get(path)?.focus();
  };
  const activate = ({ node }: Row) => {
    if (node.children) toggle(node.path, !expanded.has(node.path));
    else onSelect?.(node.path);
  };

  const onKeyDown = (event: KeyboardEvent, row: Row, index: number) => {
    const { node } = row;
    const open = node.children !== undefined && expanded.has(node.path);
    const move: Record<string, () => void> = {
      ArrowDown: () => focus(rows[index + 1]?.node.path),
      ArrowUp: () => focus(rows[index - 1]?.node.path),
      Home: () => focus(rows[0]?.node.path),
      End: () => focus(rows.at(-1)?.node.path),
      ArrowRight: () => {
        if (!node.children) return;
        if (open)
          focus(rows[index + 1]?.level === row.level + 1 ? rows[index + 1]?.node.path : undefined);
        else toggle(node.path, true);
      },
      ArrowLeft: () => {
        if (open) toggle(node.path, false);
        else focus(row.parent);
      },
      Enter: () => activate(row),
      " ": () => activate(row),
    };
    const action = move[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  return (
    <div data-slot="file-tree" className={cn(styles.root, className)} {...props}>
      {stale && (
        <p className={styles.stale}>The runner is offline. This is the tree as last seen.</p>
      )}
      <div role="tree" aria-label={label} data-stale={stale || undefined} className={styles.tree}>
        {rows.map((row, index) => {
          const { node } = row;
          const folder = node.children !== undefined;
          const open = folder && expanded.has(node.path);
          const { change } = node;
          return (
            <div
              key={node.path}
              ref={(element) => {
                if (element) items.current.set(node.path, element);
                else items.current.delete(node.path);
              }}
              role="treeitem"
              aria-level={row.level}
              aria-posinset={row.position}
              aria-setsize={row.size}
              aria-expanded={folder ? open : undefined}
              aria-selected={folder ? undefined : node.path === selected}
              aria-busy={node.loading || undefined}
              tabIndex={node.path === tabStop ? 0 : -1}
              data-deleted={change?.status === "deleted" || undefined}
              className={styles.row}
              // the spec's indent: 14px for each level
              style={{ paddingLeft: `calc(var(--space-2) + ${row.level - 1} * 14px)` }}
              onClick={() => activate(row)}
              onFocus={() => setActive(node.path)}
              onKeyDown={(event) => onKeyDown(event, row, index)}
            >
              {folder ? (
                <>
                  <span className={styles.chevron} data-open={open || undefined}>
                    <Icon icon={Expand} size={12} />
                  </span>
                  <Icon icon={open ? DirectoryOpen : Directory} size={14} />
                </>
              ) : (
                <Icon icon={File} size={14} />
              )}
              <span className={cn(styles.name, !folder && styles.file)}>{node.name}</span>
              {change && <span className={styles.srOnly}>, {changeWords(change)}</span>}
              <span className={styles.trailing}>
                {node.loading && (
                  <span className={styles.spin}>
                    <Icon icon={Busy} size={14} />
                  </span>
                )}
                {node.path === editing && (
                  <StatusDot state="working" label="The agent is editing this file" />
                )}
                {change?.status === "new" ? (
                  <Badge variant="success" aria-hidden>
                    New
                  </Badge>
                ) : (
                  change && (
                    <span className={styles.stat} aria-hidden>
                      {change.added !== undefined && (
                        <span className={styles.added}>+{change.added}</span>
                      )}
                      {change.removed !== undefined && (
                        <span className={styles.removed}>−{change.removed}</span>
                      )}
                    </span>
                  )
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
