import type { ComponentProps, ReactNode } from "react";
import { File } from "@pierre/diffs/react";
import { cn } from "../../lib/cn.ts";
import { useThemeType } from "../../lib/theme.ts";
import { Button } from "../Button/index.ts";
import { CodeBlockCopyButton } from "../CodeBlock/index.ts";
import { CODE_THEME, codeViewClass } from "../CodeView/index.ts";
import { Icon } from "../Icon/index.ts";
import { CodeFile, OpenInEditor } from "../Icon/icons.ts";
import { Skeleton } from "../Skeleton/index.ts";
import { ToggleGroup, ToggleGroupItem } from "../ToggleGroup/index.ts";
import styles from "./FileViewer.module.css";

/**
 * `ready` has contents to show. `unreadable` is binary or too large to draw. `deleted` was
 * removed in this session.
 */
export type FileViewerState = "loading" | "ready" | "unreadable" | "deleted";

export interface FileViewerProps extends Omit<ComponentProps<"section">, "children"> {
  /** the file's path from the repository's root */
  path: string;
  state?: FileViewerState;
  /** the file's text, when it is `ready` */
  contents?: string;
  /** why it cannot be drawn: "This file is binary", "This file is too large to show" */
  reason?: string;
  /** shows the File or Changes toggle, on a file the session changed */
  view?: "file" | "changes";
  onViewChange?: (view: "file" | "changes") => void;
  /** who is editing the file now, with their mark: the footer says so */
  editing?: ReactNode;
  /** the line that has focus, for the footer */
  line?: number;
  /** the runner is offline: this is the last synced copy */
  stale?: boolean;
  /** given to the owner: opens the worktree path in their own editor */
  onOpenInEditor?: () => void;
}

/**
 * Reads a file from the session's worktree in the output pane. A bar with the path, a numbered
 * view of the file filling the pane, and a footer saying who is editing it and which line has
 * focus. It is read-only on purpose: to change a line, people comment on it or open the
 * worktree in their own editor. The file is drawn by the `File` view of `@pierre/diffs`.
 */
export function FileViewer({
  path,
  state = "ready",
  contents = "",
  reason,
  view,
  onViewChange,
  editing,
  line,
  stale = false,
  onOpenInEditor,
  className,
  ...props
}: FileViewerProps) {
  const themeType = useThemeType();
  const openInEditor = onOpenInEditor && (
    <Button variant="outline" size="sm" onClick={onOpenInEditor}>
      <Icon icon={OpenInEditor} />
      Open in editor
    </Button>
  );

  return (
    <section
      data-slot="file-viewer"
      data-state={state}
      aria-label={path}
      aria-busy={state === "loading" || undefined}
      className={cn(styles.root, className)}
      {...props}
    >
      <div className={styles.bar}>
        <span className={styles.path}>
          <Icon icon={CodeFile} size={14} />
          <span className={styles.pathText}>{path}</span>
        </span>
        {view !== undefined && (
          <ToggleGroup
            aria-label="View"
            value={view}
            onValueChange={(next) => {
              if (next === "file" || next === "changes") onViewChange?.(next);
            }}
          >
            <ToggleGroupItem value="file">File</ToggleGroupItem>
            <ToggleGroupItem value="changes">Changes</ToggleGroupItem>
          </ToggleGroup>
        )}
        <CodeBlockCopyButton value={path} label="Copy path" />
      </div>

      {stale && (
        <p className={styles.notice}>The runner is offline. This is the last copy it sent.</p>
      )}

      {state === "loading" && (
        <div className={styles.loading}>
          <Skeleton className={styles.line} />
          <Skeleton className={styles.lineShort} />
          <Skeleton className={styles.line} />
          <Skeleton className={styles.lineShorter} />
        </div>
      )}
      {state === "ready" && (
        // a file taller or wider than the pane scrolls here, so the keyboard must reach it
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        <div role="group" aria-label="File contents" tabIndex={0} className={styles.body}>
          <File
            // a trailing newline would draw as an empty last line
            file={{
              name: path,
              contents: contents.endsWith("\n") ? contents.slice(0, -1) : contents,
            }}
            className={codeViewClass}
            options={{ theme: CODE_THEME, themeType, disableFileHeader: true, overflow: "scroll" }}
          />
        </div>
      )}
      {(state === "unreadable" || state === "deleted") && (
        <div className={styles.message}>
          <p>{state === "deleted" ? "This file was deleted in this session." : reason}</p>
          {state === "unreadable" && openInEditor}
        </div>
      )}

      {(editing !== undefined || line !== undefined) && (
        <div role="status" className={styles.footer}>
          {editing}
          {line !== undefined && <span className={styles.lineNumber}>line {line}</span>}
        </div>
      )}
    </section>
  );
}
