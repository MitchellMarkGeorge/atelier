import { useState } from "react";
import { Badge } from "../Badge/index.ts";
import { Icon } from "../Icon/index.ts";
import { Changes, Failed, Ready, Submenu } from "../Icon/icons.ts";
import { formatDuration } from "../../lib/time.ts";
import styles from "./ChangedFiles.module.css";

export interface ChangedFile {
  path: string;
  added: number;
  removed: number;
  /** `changed` says nothing, since it is what a file here usually is */
  kind?: "new" | "changed" | "deleted" | "renamed";
}

export interface ChangedFilesProps {
  files: readonly ChangedFile[];
  /** goes to the file in Changes */
  onOpenFile?: (path: string) => void;
  /** the last tests the turn ran */
  tests?: { command: string; passed: boolean; durationMs: number };
  onOpenTests?: () => void;
  /** more than this and the rest wait behind one row */
  max?: number;
}

const KIND = { new: "New file", deleted: "Deleted", renamed: "Renamed" } as const;

/**
 * What a turn changed, under its reply: a row for each file, which opens it in Changes, and
 * whether the tests passed after it. A turn that changed nothing has no card.
 */
export function ChangedFiles({
  files,
  onOpenFile,
  tests,
  onOpenTests,
  max = 6,
}: ChangedFilesProps) {
  const [all, setAll] = useState(false);
  if (files.length === 0 && tests === undefined) return null;
  // one more row costs no more than the row that would hide it
  const shown = all || files.length <= max + 1 ? files : files.slice(0, max);
  const hidden = files.length - shown.length;
  return (
    <ul aria-label="What changed" data-slot="changed-files" className={styles.card}>
      {shown.map((file) => {
        const cut = file.path.lastIndexOf("/") + 1;
        return (
          <li key={file.path}>
            <button type="button" className={styles.row} onClick={() => onOpenFile?.(file.path)}>
              <Icon icon={Changes} size={14} />
              {/* the folder gives way first, since the name is what tells files apart */}
              <span className={styles.path}>
                <span className={styles.folder}>{file.path.slice(0, cut)}</span>
                <span className={styles.name}>{file.path.slice(cut)}</span>
              </span>
              {file.kind !== undefined && file.kind !== "changed" && (
                <Badge variant="secondary">{KIND[file.kind]}</Badge>
              )}
              <span className={styles.counts}>
                <span className={styles.added}>+{file.added}</span>{" "}
                <span className={styles.removed}>−{file.removed}</span>
              </span>
              <Icon icon={Submenu} size={14} />
            </button>
          </li>
        );
      })}
      {hidden > 0 && (
        <li>
          <button type="button" className={styles.row} onClick={() => setAll(true)}>
            <span className={styles.more}>Show {hidden} more</span>
          </button>
        </li>
      )}
      {tests && (
        <li>
          <button
            type="button"
            className={styles.row}
            data-tests={tests.passed ? "passed" : "failed"}
            onClick={onOpenTests}
          >
            <Icon icon={tests.passed ? Ready : Failed} size={14} />
            <span className={styles.path}>
              <span className={styles.name}>
                {tests.command} {tests.passed ? "passed" : "failed"}
              </span>
            </span>
            <span className={styles.counts}>{formatDuration(tests.durationMs)}</span>
            <Icon icon={Submenu} size={14} />
          </button>
        </li>
      )}
    </ul>
  );
}
