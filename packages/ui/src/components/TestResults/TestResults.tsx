import { useId, useState, type ComponentProps } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { cn } from "../../lib/cn.ts";
import { formatClock, formatDuration, formatNumber } from "../../lib/time.ts";
import { Badge, type BadgeVariant } from "../Badge/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Close, Expand, type IconComponent } from "../Icon/icons.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./TestResults.module.css";

/**
 * How a run ended. `finished` is a run whose command hides its result, as `pnpm test | tail`
 * does: it is never shown as a pass, because that would be a guess.
 */
export type TestRunState = "running" | "passed" | "failed" | "finished" | "stopped";

export interface TestRunData {
  id: string;
  command: string;
  state: TestRunState;
  startedAt: Date;
  /** how long it ran, or has been running */
  durationMs: number;
  exitCode?: number;
  /** what it printed. A running run shows none: the output arrives when it finishes */
  output?: string;
}

const RESULT: Record<
  Exclude<TestRunState, "running">,
  { word: string; variant: BadgeVariant; icon?: IconComponent }
> = {
  passed: { word: "Passed", variant: "success", icon: Check },
  failed: { word: "Failed", variant: "danger", icon: Close },
  finished: { word: "Finished", variant: "secondary" },
  stopped: { word: "Stopped", variant: "secondary" },
};

export interface TestRunProps extends Omit<ComponentProps<"div">, "children"> {
  run: TestRunData;
  /** how many lines of output show before "Show all" */
  tailLines?: number;
}

/**
 * One test run as a card: the command, how long it took and when, and how it ended, over its
 * output. Atelier knows the command, whether it ended in an error and what it printed. It
 * does not read test frameworks, so there is never a count of tests here. A failed run opens
 * by itself at the end of its output.
 */
export function TestRun({ run, tailLines = 12, className, ...props }: TestRunProps) {
  const [all, setAll] = useState(false);
  const outputId = useId();
  const duration = formatDuration(run.durationMs);

  if (run.state === "running") {
    return (
      <div
        data-slot="test-run"
        data-state="running"
        className={cn(styles.run, className)}
        {...props}
      >
        <div className={styles.head}>
          <span className={styles.command}>{run.command}</span>
          <span className={styles.srOnly}>, </span>
          <span className={styles.running}>
            <StatusDot state="working" />
            Running · {duration}
          </span>
        </div>
        <p className={styles.note}>The output shows when it finishes.</p>
      </div>
    );
  }

  const result = RESULT[run.state];
  const text = (run.output ?? "").replace(/\n$/, "");
  const lines = text === "" ? [] : text.split("\n");
  const cut = lines.length > tailLines;
  const shown = cut && !all ? lines.slice(-tailLines).join("\n") : text;
  const meta = [
    run.state === "failed" && run.exitCode !== undefined && `exit ${run.exitCode}`,
    duration,
    formatClock(run.startedAt),
  ].filter(Boolean);

  return (
    <Collapsible.Root
      data-slot="test-run"
      data-state={run.state}
      defaultOpen={run.state === "failed"}
      className={cn(styles.run, className)}
      {...props}
    >
      {/* read in this order, so the run's name is its command and then its result */}
      <Collapsible.Trigger className={cn(styles.head, styles.trigger)}>
        <span className={styles.chevron}>
          <Icon icon={Expand} size={14} />
        </span>
        <span className={styles.command}>{run.command}</span>
        <span className={styles.srOnly}>, </span>
        <Badge variant={result.variant} className={styles.result}>
          {result.icon && <Icon icon={result.icon} />}
          {result.word}
        </Badge>
        <span className={styles.srOnly}>, </span>
        <span className={styles.meta}>{meta.join(" · ")}</span>
      </Collapsible.Trigger>
      {run.state === "finished" && (
        <p className={styles.note}>Atelier can’t tell if this passed. Open the output to check.</p>
      )}
      <Collapsible.Panel className={styles.panel}>
        {text === "" ? (
          <p className={styles.note}>It printed nothing.</p>
        ) : (
          <pre
            id={outputId}
            role="region"
            aria-label={`Output of ${run.command}`}
            tabIndex={0}
            className={styles.output}
          >
            {shown}
          </pre>
        )}
        {cut && (
          <button
            type="button"
            aria-expanded={all}
            aria-controls={outputId}
            className={styles.more}
            onClick={() => setAll(!all)}
          >
            <span className={styles.moreChevron}>
              <Icon icon={Expand} size={14} />
            </span>
            {all ? "Show the last lines" : `Show all ${formatNumber(lines.length)} lines`}
          </button>
        )}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

export interface TestResultsProps extends Omit<ComponentProps<"div">, "children"> {
  /** the session's test runs, newest first */
  runs: readonly TestRunData[];
}

/** The whole of the Tests tab: one card for each run, or a line saying there are none yet. */
export function TestResults({ runs, className, ...props }: TestResultsProps) {
  if (runs.length === 0) {
    return (
      <p data-slot="test-results-empty" className={cn(styles.empty, className)}>
        No tests yet. Runs appear here when the agent runs a test command.
      </p>
    );
  }
  return (
    <div data-slot="test-results" role="list" className={cn(styles.list, className)} {...props}>
      {runs.map((run) => (
        <div key={run.id} role="listitem">
          <TestRun run={run} />
        </div>
      ))}
    </div>
  );
}
