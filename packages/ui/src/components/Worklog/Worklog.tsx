import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { formatDuration } from "../../lib/time.ts";
import { CheckpointDiamond } from "../CheckpointMarker/index.ts";
import { Steps, TimelineStep, type TimelineStepProps } from "../TimelineStep/index.ts";
import { ToggleGroup, ToggleGroupItem } from "../ToggleGroup/index.ts";
import styles from "./Worklog.module.css";

/** One line for each turn, one for each step, or everything open. */
export type WorklogDetail = "summary" | "steps" | "full";

const DETAILS: readonly { value: WorklogDetail; label: string }[] = [
  { value: "summary", label: "Summary" },
  { value: "steps", label: "Steps" },
  { value: "full", label: "Full" },
];

export type WorklogStep = Pick<
  TimelineStepProps,
  "kind" | "mark" | "verb" | "target" | "meta" | "state" | "children" | "prose"
> & {
  /** also its address on the page, so it can be linked to */
  id: string;
};

export interface WorklogTurn {
  id: string;
  /** the checkpoint saved before it */
  checkpoint: number;
  /** the start of the prompt */
  prompt: string;
  /** "10:02" */
  time: string;
  durationMs: number;
  steps: readonly WorklogStep[];
}

export interface WorklogProps extends Omit<ComponentProps<"div">, "children"> {
  turns: readonly WorklogTurn[];
  /** the reader's own choice. It changes nothing for anyone else */
  detail?: WorklogDetail;
  defaultDetail?: WorklogDetail;
  onDetailChange?: (detail: WorklogDetail) => void;
  /** scrolls the conversation to a turn */
  onGoToTurn?: (id: string) => void;
}

const count = (value: number, one: string) => `${value} ${value === 1 ? one : `${one}s`}`;

/**
 * Every step the agent took, turn by turn, for someone who wants more than the conversation
 * shows. It follows the newest step while the reader is at its end, and stays put otherwise.
 */
export function Worklog({
  turns,
  detail: given,
  defaultDetail = "steps",
  onDetailChange,
  onGoToTurn,
  className,
  ...props
}: WorklogProps) {
  const [own, setOwn] = useState(defaultDetail);
  const detail = given ?? own;
  const scroller = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const steps = turns.reduce((sum, turn) => sum + turn.steps.length, 0);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && atEnd.current) element.scrollTop = element.scrollHeight;
  }, [turns]);

  return (
    <div data-slot="worklog" className={cn(styles.worklog, className)} {...props}>
      <div className={styles.bar}>
        <ToggleGroup
          aria-label="Detail"
          value={detail}
          onValueChange={(next) => {
            const chosen = DETAILS.find((item) => item.value === next)?.value;
            if (chosen === undefined) return;
            setOwn(chosen);
            onDetailChange?.(chosen);
          }}
        >
          {DETAILS.map((item) => (
            <ToggleGroupItem key={item.value} value={item.value}>
              {item.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className={styles.quiet}>
          {count(turns.length, "turn")} · {count(steps, "step")}
        </span>
      </div>
      <div
        ref={scroller}
        role="region"
        aria-label="Worklog"
        // it scrolls, so the keyboard must be able to reach it
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className={styles.turns}
        onScroll={({ currentTarget: element }) => {
          atEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
        }}
      >
        {turns.map((turn) => (
          <section key={turn.id} className={styles.turn}>
            <h3 className={styles.heading}>
              <CheckpointDiamond />
              <span className={styles.number}>#{turn.checkpoint}</span>
              {onGoToTurn ? (
                <button
                  type="button"
                  className={cn(styles.prompt, styles.go)}
                  onClick={() => onGoToTurn(turn.id)}
                >
                  {turn.prompt}
                </button>
              ) : (
                <span className={styles.prompt}>{turn.prompt}</span>
              )}
              <span className={styles.quiet}>
                {detail === "summary"
                  ? `${formatDuration(turn.durationMs)} · ${count(turn.steps.length, "step")}`
                  : turn.time}
              </span>
            </h3>
            {detail !== "summary" && turn.steps.length > 0 && (
              <Steps role="list">
                {turn.steps.map(({ id, children, ...step }) => (
                  <TimelineStep
                    // a new level sets every step again, over what was opened by hand
                    key={`${detail}-${id}`}
                    id={id}
                    role="listitem"
                    {...step}
                    {...(detail === "full" ? { defaultOpen: true } : {})}
                  >
                    {children}
                  </TimelineStep>
                ))}
              </Steps>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
