import {
  createContext,
  use,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "../../lib/cn.ts";
import { Fold } from "../Collapsible/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Changes,
  File,
  Submenu,
  Tests,
  Thinking,
  Tool,
  TrustRun,
  type IconComponent,
} from "../Icon/icons.ts";
import styles from "./TimelineStep.module.css";

/** What the agent did: read, thought, changed a file, ran a command, ran tests, called a tool. */
export type StepKind = "read" | "thought" | "change" | "command" | "test" | "tool";

/** `live` is happening now, `failed` ended in an error, `rolled-back` was undone by a rollback. */
export type StepState = "live" | "done" | "failed" | "rolled-back";

const KIND_ICON: Record<StepKind, IconComponent> = {
  read: File,
  thought: Thinking,
  change: Changes,
  command: TrustRun,
  test: Tests,
  tool: Tool,
};

/** Whether a turn's steps have been on screen already: a step that comes after that is new. */
const Shown = createContext<RefObject<boolean> | null>(null);

export interface TimelineStepProps extends Omit<ComponentProps<"div">, "children"> {
  kind: StepKind;
  /** in place of the kind's icon: the logo of the server whose tool was called, at 14px */
  mark?: ReactNode;
  /** past tense when done ("Read", "Created", "Ran"), present while live ("Editing") */
  verb: string;
  /** what it acted on: a path, a command, "4 files in src/cart" */
  target?: string;
  /** at the right: the duration, a diff count, an exit code in words, a trust chip */
  meta?: ReactNode;
  state?: StepState;
  /** what opens under the row: prose for a thought, a Terminal, a diff. Without it the row is not a button */
  children?: ReactNode;
  /** a thought's body: quiet prose behind a rule, in place of a block */
  prose?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * One thing the agent did, as a 26px row: kind icon, verb, target, meta, chevron, and a body
 * when open. A live step sits on `agent-subtle`; a failed one has its verb and icon in
 * `danger` and opens by default; a rolled-back one is struck through. Verb and target are
 * text, so the icon is decoration.
 */
export function TimelineStep({
  kind,
  mark,
  verb,
  target,
  meta,
  state = "done",
  children,
  prose = false,
  open,
  defaultOpen,
  onOpenChange,
  className,
  ...props
}: TimelineStepProps) {
  // the reader's own choice, once they make one, outlasts the step's
  const [chosen, setChosen] = useState<boolean>();
  const shown = use(Shown);
  const [arrives] = useState(() => shown?.current === true);
  const bodyId = useId();
  const hasBody = children !== undefined && children !== null && children !== "";
  const isOpen = open ?? chosen ?? defaultOpen ?? state === "failed";
  const row = (
    <>
      {mark ?? <Icon icon={KIND_ICON[kind]} />}
      <span className={styles.verb}>{verb}</span>
      <span className={styles.target}>{target}</span>
      <span className={styles.meta}>
        {meta}
        {hasBody && (
          <span className={styles.chevron}>
            <Icon icon={Submenu} size={14} />
          </span>
        )}
      </span>
    </>
  );

  return (
    <div
      data-slot="timeline-step"
      data-kind={kind}
      data-state={state}
      data-arrives={arrives || undefined}
      className={cn(styles.step, className)}
      {...props}
    >
      {hasBody ? (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? bodyId : undefined}
          className={cn(styles.row, styles.trigger)}
          onClick={() => {
            setChosen(!isOpen);
            onOpenChange?.(!isOpen);
          }}
        >
          {row}
        </button>
      ) : (
        <div className={styles.row}>{row}</div>
      )}
      {hasBody && isOpen && (
        <div id={bodyId} className={cn(styles.body, prose && styles.prose)}>
          {children}
        </div>
      )}
    </div>
  );
}

export interface StepsProps extends ComponentProps<"div"> {
  /**
   * false folds them into the `TurnSummary` above: when the turn ends, or when its line is
   * pressed. Keep `Steps` mounted for this
   */
  open?: boolean;
}

/**
 * A turn's steps, joined by a rail on their left. One that is added while they are on screen
 * opens its own place at the end.
 */
export function Steps({ open = true, ...props }: StepsProps) {
  return (
    <Fold open={open}>
      <Rail {...props} />
    </Fold>
  );
}

function Rail({ className, ...props }: ComponentProps<"div">) {
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
  }, []);
  return (
    <Shown value={shown}>
      <div data-slot="steps" className={cn(styles.steps, className)} {...props} />
    </Shown>
  );
}

export interface TurnProps extends Omit<ComponentProps<"div">, "children"> {
  /** the agent's square. Left out when one person works alone, where it would only repeat */
  mark?: ReactNode;
  children: ReactNode;
}

/** Everything the agent did and said in answer to one prompt: its square, then the column. */
export function Turn({ mark, className, children, ...props }: TurnProps) {
  // a group and not a region: a long session would give the page dozens of landmarks
  return (
    <div
      role="group"
      data-slot="turn"
      aria-label="Agent turn"
      className={cn(styles.turn, mark === undefined && styles.solo, className)}
      {...props}
    >
      {mark}
      <div className={styles.turnMain}>{children}</div>
    </div>
  );
}

export interface TurnSummaryProps extends Omit<ComponentProps<"button">, "type"> {
  /** the turn's steps are showing */
  expanded: boolean;
}

/**
 * A finished turn as one line: "Worked 2m 14s · 9 steps · 3 files +86 −4 · 21k tokens". It
 * opens to the `Steps` under it, whose `open` is this one's `expanded`.
 */
export function TurnSummary({ expanded, className, children, ...props }: TurnSummaryProps) {
  return (
    <button
      type="button"
      data-slot="turn-summary"
      aria-expanded={expanded}
      className={cn(styles.summary, className)}
      {...props}
    >
      <span className={styles.chevron}>
        <Icon icon={Submenu} size={14} />
      </span>
      <span className={styles.summaryText}>{children}</span>
    </button>
  );
}
