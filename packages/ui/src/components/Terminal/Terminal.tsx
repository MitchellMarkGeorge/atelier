import { useId, useState, type ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { formatDuration } from "../../lib/time.ts";
import { Button } from "../Button/index.ts";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockFooter,
  CodeBlockMore,
} from "../CodeBlock/index.ts";
import { Icon } from "../Icon/index.ts";
import { Busy, Failed, Ready, Stop } from "../Icon/icons.ts";
import { parseAnsi, stripAnsi } from "./ansi.ts";
import styles from "./Terminal.module.css";

/** How many lines of output show before "Show all". */
const TAIL = 200;

export type TerminalState = "running" | "finished" | "failed" | "stopped";

export interface TerminalProps extends Omit<ComponentProps<"div">, "children"> {
  /** what ran, without the prompt */
  command: string;
  /** what it printed so far. Its colours are read as weight and quietness only */
  output?: string;
  state: TerminalState;
  /** shown for a failed command: "exit 128" */
  exitCode?: number;
  /** how long it ran, or has been running */
  durationMs: number;
  /** who stopped it, as the sentence ends: "Sam", "you" */
  stoppedBy?: string;
  /** given to people with Run trust: shows Stop while the command runs */
  onStop?: () => void;
}

/**
 * The body of a command step: what ran on the runner and what it printed. It is read-only,
 * with no window chrome. The footer says how the command ended in an icon and words. It is
 * not a live region: the step's own row announces the start and the result.
 */
export function Terminal({
  command,
  output = "",
  state,
  exitCode,
  durationMs,
  stoppedBy,
  onStop,
  className,
  ...props
}: TerminalProps) {
  const [all, setAll] = useState(false);
  const contentId = useId();
  const text = output.endsWith("\n") ? output.slice(0, -1) : output;
  const lines = text === "" ? [] : text.split("\n");
  const cut = lines.length > TAIL;
  const shown = cut && !all ? lines.slice(-TAIL).join("\n") : text;
  const duration = formatDuration(durationMs);

  return (
    <CodeBlock data-slot="terminal" data-state={state} className={cn(className)} {...props}>
      <CodeBlockContent id={contentId} label={`Output of ${command}`}>
        <span className={styles.prompt}>$ </span>
        {command}
        {shown !== "" && "\n"}
        {parseAnsi(shown).map((run, index) =>
          run.bold || run.dim ? (
            <span
              // oxlint-disable-next-line react/no-array-index-key -- runs have no identity but their place
              key={index}
              className={cn(run.bold && styles.bold, run.dim && styles.dim)}
            >
              {run.text}
            </span>
          ) : (
            run.text
          ),
        )}
      </CodeBlockContent>
      {cut && (
        <CodeBlockMore
          expanded={all}
          total={lines.length}
          aria-controls={contentId}
          onClick={() => setAll(!all)}
        />
      )}
      <CodeBlockFooter>
        {state === "running" && (
          <>
            <span className={styles.spin}>
              <Icon icon={Busy} size={14} />
            </span>
            running · {duration}
          </>
        )}
        {state === "finished" && (
          <>
            <span className={styles.success}>
              <Icon icon={Ready} size={14} />
            </span>
            finished · {duration}
          </>
        )}
        {state === "failed" && (
          <>
            <span className={styles.danger}>
              <Icon icon={Failed} size={14} />
            </span>
            <span>
              <span className={styles.exit}>
                {exitCode === undefined ? "failed" : `exit ${exitCode}`}
              </span>{" "}
              · {duration}
            </span>
          </>
        )}
        {state === "stopped" && (
          <>
            <span className={styles.idle}>
              <Icon icon={Stop} size={14} />
            </span>
            {stoppedBy === undefined ? "stopped" : `stopped by ${stoppedBy}`} · {duration}
          </>
        )}
        <CodeBlockActions>
          {state === "running"
            ? onStop && (
                <Button variant="ghost" size="sm" onClick={onStop}>
                  <Icon icon={Stop} />
                  Stop
                </Button>
              )
            : text !== "" && <CodeBlockCopyButton value={stripAnsi(text)} label="Copy output" />}
        </CodeBlockActions>
      </CodeBlockFooter>
    </CodeBlock>
  );
}
