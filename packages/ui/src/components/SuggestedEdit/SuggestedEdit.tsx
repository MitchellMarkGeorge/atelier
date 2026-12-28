import { useMemo } from "react";
import { getFiletypeFromFileName, parseDiffFromFile, type FileDiffMetadata } from "@pierre/diffs";
import { Editor, type EditorFactory } from "@pierre/diffs/edit";
import { EditProvider, FileDiff } from "@pierre/diffs/react";
import { cn } from "../../lib/cn.ts";
import { useThemeType } from "../../lib/theme.ts";
import { CODE_THEME, codeViewClass, editorTheme } from "../CodeView/index.ts";
import { IconButton } from "../Button/index.ts";
import { Close } from "../Icon/icons.ts";
import styles from "./SuggestedEdit.module.css";

/** Some lines of a file, as they are now. */
export interface CodeLines {
  text: string;
  /** the file they are in, which also says how to colour them */
  path: string;
  /** the first line's number */
  start: number;
}

const createEditor: EditorFactory<undefined, undefined> = (type, options, key) =>
  new Editor(type, options, key);

/** "line 8", "lines 8 to 10" */
function where({ text, start }: CodeLines): string {
  const count = text.split("\n").length;
  return count === 1 ? `line ${start}` : `lines ${start} to ${start + count - 1}`;
}

/**
 * The change from the lines to the writer's version. The library draws nothing when two sides
 * are the same, so an edit that has not begun is given to it as one block of unchanged lines.
 */
function toDiff(lines: CodeLines, text: string, name: string): FileDiffMetadata {
  const lang = getFiletypeFromFileName(lines.path);
  // the name is what a screen reader calls the code. Each side ends its last line, or the view
  // says that the file has no newline at its end
  const side = (contents: string) => ({ name, contents: `${contents}\n`, lang });
  const diff = parseDiffFromFile(side(lines.text), side(text));
  if (diff.hunks.length > 0) return diff;
  const count = diff.additionLines.length;
  return {
    ...diff,
    splitLineCount: count,
    unifiedLineCount: count,
    hunks: [
      {
        collapsedBefore: 0,
        splitLineStart: 0,
        splitLineCount: count,
        unifiedLineStart: 0,
        unifiedLineCount: count,
        additionStart: 1,
        additionCount: count,
        additionLines: 0,
        additionLineIndex: 0,
        deletionStart: 1,
        deletionCount: count,
        deletionLines: 0,
        deletionLineIndex: 0,
        hunkContent: [
          { type: "context", lines: count, additionLineIndex: 0, deletionLineIndex: 0 },
        ],
        noEOFCRAdditions: false,
        noEOFCRDeletions: false,
      },
    ],
  };
}

function useDiff({ path, start, text }: CodeLines, suggestion: string, name: string) {
  return useMemo(
    () => toDiff({ path, start, text }, suggestion, name),
    [path, start, text, suggestion, name],
  );
}

function useOptions() {
  return {
    theme: CODE_THEME,
    themeType: useThemeType(),
    disableFileHeader: true,
    // these are a few lines on their own, so counting from 1 would be wrong. The heading says which
    disableLineNumbers: true,
    diffStyle: "unified",
    diffIndicators: "classic",
    expandUnchanged: true,
    overflow: "wrap",
  } as const;
}

export interface SuggestedEditProps {
  /** the lines as they are */
  lines: CodeLines;
  /** the lines as the writer would have them */
  suggestion: string;
  className?: string;
}

/** A suggested edit in a thread: what it takes out and what it puts in, as a small diff. */
export function SuggestedEdit({ lines, suggestion, className }: SuggestedEditProps) {
  const heading = `Suggested edit to ${where(lines)}`;
  return (
    <div
      role="group"
      aria-label={heading}
      data-slot="suggested-edit"
      className={cn(styles.frame, className)}
    >
      <div className={styles.head}>{heading}</div>
      <FileDiff
        fileDiff={useDiff(lines, suggestion, heading)}
        className={cn(codeViewClass, styles.code)}
        options={useOptions()}
        disableWorkerPool
      />
    </div>
  );
}

export interface SuggestEditorProps {
  lines: CodeLines;
  onChange: (suggestion: string) => void;
  /** takes the edit away */
  onRemove: () => void;
  /** Esc: Tab indents in the code, so this is how the keyboard gets out of it */
  onLeave: () => void;
}

/**
 * Where an edit is written: the lines themselves, in the editor of `@pierre/diffs`, with what
 * changes marked while you type. It has the usual keys of a code editor. Mod+Enter is left to
 * the box it is in.
 */
export function SuggestEditor({ lines, onChange, onRemove, onLeave }: SuggestEditorProps) {
  const heading = `Your version of ${where(lines)}`;
  const themeType = useThemeType();
  return (
    <div
      data-slot="suggest-editor"
      className={cn(styles.frame, styles.editor)}
      // before the editor, which has its own meaning for these two
      onKeyDownCapture={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onLeave();
        }
      }}
    >
      <div className={styles.head}>
        <span className={styles.heading}>{heading}</span>
        <IconButton icon={Close} label="Take the edit away" size="sm" onClick={onRemove} />
      </div>
      <EditProvider createEditor={createEditor}>
        <FileDiff
          fileDiff={useDiff(lines, lines.text, heading)}
          className={cn(codeViewClass, styles.code)}
          options={{
            ...useOptions(),
            theme: editorTheme(themeType),
            // the signs push the code along, which the editor does not count: its caret would be
            // a character behind. The bar of a line that goes is broken, and of a new one whole
            diffIndicators: "bars",
          }}
          disableWorkerPool
          edit
          editorOptions={{
            // a few lines need no find panel, and the browser's or the app's own still works
            searchPanel: "host",
            // the caret is put at the start, or there is none until a key or a press puts it somewhere
            onAttach: (editor) => {
              const start = { line: 0, character: 0 };
              editor.setSelections([{ start, end: start, direction: "none" }]);
              editor.focus();
            },
          }}
          onEditChange={({ file }) => onChange(file.contents.replace(/\n$/, ""))}
        />
      </EditProvider>
      <p className={styles.hint}>Esc leaves the code</p>
    </div>
  );
}
