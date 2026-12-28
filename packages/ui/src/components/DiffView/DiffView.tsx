import { useState, type ComponentProps, type ReactNode } from "react";
import { PatchDiff } from "@pierre/diffs/react";
import { cn } from "../../lib/cn.ts";
import { useThemeType } from "../../lib/theme.ts";
import { Badge } from "../Badge/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Checkbox } from "../Checkbox/index.ts";
import { CODE_THEME, codeViewClass } from "../CodeView/index.ts";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import { EmptyState } from "../EmptyState/index.ts";
import { FileTree, type FileChange } from "../FileTree/index.ts";
import { Icon } from "../Icon/index.ts";
import { Comments, Expand, FileList, ViewOptions } from "../Icon/icons.ts";
import { ScrollArea } from "../ScrollArea/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./DiffView.module.css";

/** A word for a file's state, shown in its header. A plain edit has none. */
export type DiffFileStatus = "new" | "moved" | "deleted" | "generated";

const STATUS_WORDS: Record<DiffFileStatus, string> = {
  new: "New",
  moved: "Moved",
  deleted: "Deleted",
  generated: "Generated",
};

export interface DiffComment {
  /** which side of the change the line is on */
  side: "additions" | "deletions";
  lineNumber: number;
  /** the thread, or the box to write one in */
  content: ReactNode;
}

export interface DiffFileData {
  /** the file's path from the repository's root */
  path: string;
  /** the change to this one file, as a unified diff */
  patch?: string;
  status?: DiffFileStatus;
  added?: number;
  removed?: number;
  /** how many comment threads the file has */
  commentCount?: number;
  /** threads and comment boxes, each under the line it is about */
  comments?: readonly DiffComment[];
  /** the viewer has ticked Viewed. The file folds, and its name goes quiet */
  viewed?: boolean;
  /** it changed after the viewer ticked it, so the tick came off */
  changedSinceViewed?: boolean;
  /** the agent is writing it now */
  writing?: boolean;
  /** said in place of lines, when there are none to show: "Image, 184 KB" */
  note?: string;
}

function split(path: string): { name: string; folder: string } {
  const at = path.lastIndexOf("/");
  return at === -1
    ? { name: path, folder: "" }
    : { name: path.slice(at + 1), folder: path.slice(0, at) };
}

function Counts({ added, removed }: { added?: number | undefined; removed?: number | undefined }) {
  // a count of zero is left out
  if (!added && !removed) return null;
  return (
    <span className={styles.counts}>
      {added ? <span className={styles.added}>+{added}</span> : null}
      {removed ? <span className={styles.removed}>−{removed}</span> : null}
    </span>
  );
}

export interface DiffFileProps extends Omit<ComponentProps<"section">, "children"> {
  file: DiffFileData;
  /** one column, or before and after side by side */
  layout?: "unified" | "split";
  /** long lines wrap under their own indent, so nothing is cut off */
  wrap?: boolean;
  /** folded to its header. Left out, a viewed or generated file starts folded */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onViewedChange?: (viewed: boolean) => void;
}

/**
 * One file of a change: a header that stays at the top while its file scrolls, then the lines,
 * drawn by `@pierre/diffs`. The header has the name, the folder, a word for the file's state,
 * the counts and Viewed. Every changed line carries its sign as text, so red and green are
 * never the only signal.
 */
export function DiffFile({
  file,
  layout = "unified",
  wrap = true,
  open,
  onOpenChange,
  onViewedChange,
  className,
  ...props
}: DiffFileProps) {
  const themeType = useThemeType();
  const [chosen, setChosen] = useState<boolean>();
  const isOpen = open ?? chosen ?? !(file.viewed || file.status === "generated");
  const { name, folder } = split(file.path);
  const toggle = () => {
    setChosen(!isOpen);
    onOpenChange?.(!isOpen);
  };

  return (
    <section
      data-slot="diff-file"
      data-viewed={file.viewed || undefined}
      aria-label={file.path}
      className={cn(styles.file, className)}
      {...props}
    >
      <div className={styles.header}>
        <button type="button" aria-expanded={isOpen} className={styles.toggle} onClick={toggle}>
          <span className={styles.chevron}>
            <Icon icon={Expand} size={14} />
          </span>
          <span className={styles.name}>{name}</span>
          {folder !== "" && <span className={styles.folder}>{folder}</span>}
        </button>
        {file.writing && (
          <span className={styles.writing}>
            <StatusDot state="working" />
            Claude is writing
          </span>
        )}
        {file.commentCount ? (
          <span className={styles.commentCount}>
            <Icon icon={Comments} size={14} />
            {file.commentCount}
            <span className={styles.srOnly}> comments</span>
          </span>
        ) : null}
        {file.status && <Badge variant="outline">{STATUS_WORDS[file.status]}</Badge>}
        {file.changedSinceViewed && <Badge variant="outline">Changed since you viewed it</Badge>}
        <Counts added={file.added} removed={file.removed} />
        {onViewedChange && (
          <label className={styles.viewed}>
            <Checkbox
              aria-label={`Viewed ${file.path}`}
              checked={file.viewed ?? false}
              onCheckedChange={(checked) => {
                // ticking Viewed folds the file
                if (checked) setChosen(false);
                onViewedChange(checked);
              }}
            />
            Viewed
          </label>
        )}
      </div>
      {isOpen &&
        (file.patch === undefined ? (
          <p className={styles.note}>{file.note ?? "There are no lines to show."}</p>
        ) : (
          <PatchDiff<ReactNode>
            patch={file.patch}
            className={cn(codeViewClass, styles.lines)}
            lineAnnotations={(file.comments ?? []).map((comment) => ({
              side: comment.side,
              lineNumber: comment.lineNumber,
              metadata: comment.content,
            }))}
            renderAnnotation={(annotation) => annotation.metadata}
            options={{
              theme: CODE_THEME,
              themeType,
              disableFileHeader: true,
              diffStyle: layout,
              diffIndicators: "classic",
              overflow: wrap ? "wrap" : "scroll",
            }}
          />
        ))}
    </section>
  );
}

export interface DiffViewProps extends Omit<ComponentProps<"section">, "children"> {
  files: readonly DiffFileData[];
  /** what is shown, as the bar's leading control: "All changes", or a menu button for it */
  scope?: ReactNode;
  onViewedChange?: (path: string, viewed: boolean) => void;
  /** whether the list of files starts open. It sits on the outside edge */
  defaultFilesOpen?: boolean;
}

/**
 * The Changes tab of the output pane: what changed. One bar (what is shown, how many files and
 * the counts, View options, Files), the code under it, and the list of files on the outside
 * edge so the code keeps its place when the list opens. There are no boxes around files.
 */
export function DiffView({
  files,
  scope = "All changes",
  onViewedChange,
  defaultFilesOpen = true,
  className,
  ...props
}: DiffViewProps) {
  const [layout, setLayout] = useState<"unified" | "split">("unified");
  const [wrap, setWrap] = useState(true);
  const [filesOpen, setFilesOpen] = useState(defaultFilesOpen);
  // a file's fold is the reader's until "Fold all files" sets every one
  const [folds, setFolds] = useState<Readonly<Record<string, boolean>>>({});
  const [selected, setSelected] = useState<string>();

  const added = files.reduce((sum, file) => sum + (file.added ?? 0), 0);
  const removed = files.reduce((sum, file) => sum + (file.removed ?? 0), 0);
  const changes: FileChange[] = files.map((file) => ({
    path: file.path,
    status: file.status === "new" ? "new" : file.status === "deleted" ? "deleted" : "modified",
    ...(file.added === undefined ? {} : { added: file.added }),
    ...(file.removed === undefined ? {} : { removed: file.removed }),
  }));

  if (files.length === 0) {
    return (
      <section data-slot="diff-view" className={cn(styles.root, className)} {...props}>
        <EmptyState illustration="changes" title="Nothing changed yet">
          Each file the agent edits shows here as it happens. Your own checkout is not touched.
        </EmptyState>
      </section>
    );
  }

  return (
    <section data-slot="diff-view" className={cn(styles.root, className)} {...props}>
      <div className={styles.bar}>
        <span className={styles.scope}>{scope}</span>
        <span className={styles.summary}>
          {files.length} {files.length === 1 ? "file" : "files"}
          <Counts added={added} removed={removed} />
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="ghost" size="sm">
                <Icon icon={ViewOptions} />
                View options
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuCheckboxItem
              checked={layout === "split"}
              onCheckedChange={(checked) => setLayout(checked ? "split" : "unified")}
            >
              Side by side
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={wrap} onCheckedChange={setWrap}>
              Wrap long lines
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setFolds(Object.fromEntries(files.map((file) => [file.path, false])))}
            >
              Fold all files
            </DropdownMenuItem>
            {onViewedChange && (
              <DropdownMenuItem
                onClick={() => {
                  for (const file of files) if (!file.viewed) onViewedChange(file.path, true);
                }}
              >
                Mark all as viewed
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <IconButton
          icon={FileList}
          label="Files"
          size="sm"
          aria-pressed={filesOpen}
          onClick={() => setFilesOpen(!filesOpen)}
        />
      </div>
      <div className={styles.body}>
        <ScrollArea aria-label="Changes" className={styles.scroll}>
          <div className={styles.code}>
            {files.map((file) => {
              const fold = folds[file.path];
              return (
                <DiffFile
                  key={file.path}
                  id={`diff-file-${file.path}`}
                  file={file}
                  layout={layout}
                  wrap={wrap}
                  {...(fold === undefined ? {} : { open: fold })}
                  onOpenChange={(open) => setFolds({ ...folds, [file.path]: open })}
                  {...(onViewedChange
                    ? {
                        onViewedChange: (viewed: boolean) => {
                          if (viewed) setFolds({ ...folds, [file.path]: false });
                          onViewedChange(file.path, viewed);
                        },
                      }
                    : {})}
                />
              );
            })}
          </div>
        </ScrollArea>
        {filesOpen && (
          <nav aria-label="Files" className={styles.files}>
            <FileTree
              label="Changed files"
              paths={files.map((file) => file.path)}
              changes={changes}
              defaultExpanded="open"
              {...(selected === undefined ? {} : { selected })}
              onSelect={(path) => {
                setSelected(path);
                document.getElementById(`diff-file-${path}`)?.scrollIntoView({ block: "start" });
              }}
            />
          </nav>
        )}
      </div>
    </section>
  );
}
