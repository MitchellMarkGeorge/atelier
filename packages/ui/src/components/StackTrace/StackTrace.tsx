import { useState, type ComponentProps, type MouseEvent } from "react";
import { cn } from "../../lib/cn.ts";
import { formatNumber } from "../../lib/time.ts";
import { Button } from "../Button/index.ts";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "../CodeBlock/index.ts";
import { Icon } from "../Icon/index.ts";
import { AskAgent } from "../Icon/icons.ts";
import styles from "./StackTrace.module.css";

export interface StackFrame {
  /** the function, when the trace names one */
  fn?: string;
  path: string;
  line: number;
  column?: number;
  /** the path is inside the repository: the frame is the project's own */
  inProject: boolean;
}

/** A frame's place as a trace writes it: "src/cart/MiniCart.tsx:22:10". */
export function frameLocation(frame: StackFrame): string {
  const column = frame.column === undefined ? "" : `:${frame.column}`;
  return `${frame.path}:${frame.line}${column}`;
}

function frameText(frame: StackFrame): string {
  const at = frameLocation(frame);
  return frame.fn === undefined ? `  at ${at}` : `  at ${frame.fn} (${at})`;
}

type Row = { kind: "frame"; frame: StackFrame } | { kind: "hidden"; count: number };

// Each run of library frames keeps its first and folds the rest into a count.
function foldLibraryFrames(frames: readonly StackFrame[]): Row[] {
  const rows: Row[] = [];
  let run = 0;
  for (const frame of frames) {
    run = frame.inProject ? 0 : run + 1;
    const last = rows.at(-1);
    if (run <= 1) rows.push({ kind: "frame", frame });
    else if (last?.kind === "hidden") last.count += 1;
    else rows.push({ kind: "hidden", count: 1 });
  }
  return rows;
}

export interface StackTraceProps extends Omit<ComponentProps<"div">, "children" | "title"> {
  /** what failed, as the block's header: the name of a test */
  title?: string;
  /** the error's type and message: "AssertionError: expected null to be an element" */
  message: string;
  frames: readonly StackFrame[];
  /** where a project frame's link goes. Without it the project's frames are text */
  frameHref?: (frame: StackFrame) => string;
  /** opens the file at that line in the output pane, in place of following the link */
  onOpenFrame?: (frame: StackFrame) => void;
  /** queues a prompt quoting the message and the top project frame */
  onAskToFix?: () => void;
}

/**
 * An error and where it came from. The project's own frames are links; library frames are
 * quiet and folded to a count until asked for. The error line is words in `danger`, so it
 * does not rest on colour.
 */
export function StackTrace({
  title,
  message,
  frames,
  frameHref,
  onOpenFrame,
  onAskToFix,
  className,
  ...props
}: StackTraceProps) {
  const [all, setAll] = useState(false);
  const library = frames.filter((frame) => !frame.inProject).length;
  const folded = foldLibraryFrames(frames);
  const canFold = folded.length < frames.length;
  const rows: Row[] = all ? frames.map((frame) => ({ kind: "frame", frame })) : folded;
  const copy = (
    <CodeBlockCopyButton
      value={[message, ...frames.map(frameText)].join("\n")}
      label="Copy trace"
    />
  );

  return (
    <div data-slot="stack-trace" className={cn(styles.root, className)} {...props}>
      <CodeBlock>
        {title === undefined ? (
          <CodeBlockActions>{copy}</CodeBlockActions>
        ) : (
          <CodeBlockHeader>
            <CodeBlockTitle>{title}</CodeBlockTitle>
            <CodeBlockActions>{copy}</CodeBlockActions>
          </CodeBlockHeader>
        )}
        <CodeBlockContent label={title === undefined ? "Stack trace" : `Stack trace of ${title}`}>
          <span className={styles.message}>{message}</span>
          {frames.length === 0 && (
            <span className={styles.quiet}>{"\n  No source available."}</span>
          )}
          {rows.map((row, index) => {
            if (row.kind === "hidden") {
              return (
                // oxlint-disable-next-line react/no-array-index-key -- a trace's rows keep their order
                <span key={index} className={styles.quiet}>
                  {`\n  … ${formatNumber(row.count)} more library ${row.count === 1 ? "frame" : "frames"}`}
                </span>
              );
            }
            const { frame } = row;
            if (!frame.inProject) {
              return (
                // oxlint-disable-next-line react/no-array-index-key -- a trace's rows keep their order
                <span key={index} className={styles.quiet}>
                  {`\n${frameText(frame)}`}
                </span>
              );
            }
            const at = frameLocation(frame);
            const link =
              frameHref === undefined ? (
                at
              ) : (
                <a
                  href={frameHref(frame)}
                  className={styles.own}
                  onClick={(event: MouseEvent) => {
                    if (!onOpenFrame) return;
                    event.preventDefault();
                    onOpenFrame(frame);
                  }}
                >
                  {at}
                </a>
              );
            return (
              // oxlint-disable-next-line react/no-array-index-key -- a trace's rows keep their order
              <span key={index}>
                {frame.fn === undefined ? "\n  at " : `\n  at ${frame.fn} (`}
                {link}
                {frame.fn !== undefined && ")"}
              </span>
            );
          })}
        </CodeBlockContent>
      </CodeBlock>
      {(onAskToFix !== undefined || canFold) && (
        <div className={styles.actions}>
          {onAskToFix !== undefined && (
            <Button variant="outline" size="sm" onClick={onAskToFix}>
              <Icon icon={AskAgent} />
              Ask the agent to fix
            </Button>
          )}
          {canFold && (
            <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>
              {all ? "Hide library frames" : `Show library frames`}
            </Button>
          )}
        </div>
      )}
      <span className={styles.srOnly} aria-live="polite">
        {all ? `Showing all ${formatNumber(library)} library frames` : ""}
      </span>
    </div>
  );
}
