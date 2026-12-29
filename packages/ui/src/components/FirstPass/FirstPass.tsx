import { useId, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Button } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "../DropdownMenu/index.ts";
import { EmptyState } from "../EmptyState/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Close,
  Forward,
  Hide,
  Ready,
  Stop,
  Submenu,
  Trust,
  Unsure,
  type IconComponent,
} from "../Icon/icons.ts";
import { RadioGroup, RadioGroupItem } from "../RadioGroup/index.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import { StatusPill } from "../StatusPill/index.ts";
import styles from "./FirstPass.module.css";

export type FirstPassState =
  | { kind: "checking"; read: number; of: number; found: number }
  /** some of what it found is for the owner to decide */
  | { kind: "for-you"; found: number; fixed: number; yours: number }
  /** lines of the summary that the code does not bear out */
  | { kind: "not-true"; lines: number };

export interface FirstPassBarProps {
  state: FirstPassState;
  /** who is asked after it: "Jonas". Left out when the owner works alone */
  reviewer?: string;
  agent?: { name: string; mark?: ReactNode };
  onStop?: () => void;
  /** asks without waiting for it, or leaves what is left for them */
  onAskNow?: () => void;
}

/**
 * Over the message box while the first pass runs, and while something is left for the owner,
 * in a `Fold`. It never holds anyone up: asking now is always one press away.
 */
export function FirstPassBar({
  state,
  reviewer,
  agent = { name: "Claude" },
  onStop,
  onAskNow,
}: FirstPassBarProps) {
  const checking = state.kind === "checking";
  let title: string;
  let detail: string;
  let ask: string;
  if (state.kind === "checking") {
    title =
      reviewer === undefined
        ? "Checking before you open the pull request"
        : `Checking before ${reviewer} is asked`;
    detail = `${state.read} of ${state.of} files read · ${state.found} found so far`;
    ask = `Ask ${reviewer} now`;
  } else if (state.kind === "for-you") {
    title = `${state.found} found, ${state.fixed} fixed, ${state.yours} for you`;
    detail =
      reviewer === undefined
        ? "The pull request waits until this is settled"
        : `${reviewer} is asked as soon as this is settled`;
    ask = `Leave ${state.yours === 1 ? "it" : "them"} for ${reviewer}`;
  } else {
    title =
      state.lines === 1
        ? "One line of the summary is not true"
        : `${state.lines} lines of the summary are not true`;
    detail =
      reviewer === undefined
        ? "Settle it before it becomes the description"
        : `Settle ${state.lines === 1 ? "it" : "them"}, and ${reviewer} is asked`;
    ask = `Ask ${reviewer} anyway`;
  }
  return (
    <div role="status" data-slot="first-pass-bar" className={styles.bar}>
      {checking ? (
        <AgentMark
          name={agent.name}
          size="sm"
          working
          {...(agent.mark === undefined ? {} : { mark: agent.mark })}
        />
      ) : (
        <StatusDot state="waiting" />
      )}
      <span className={styles.words}>
        <span className={styles.name}>{title}</span>
        <span className={styles.quiet}>{detail}</span>
      </span>
      {checking && (
        <Button variant="ghost" size="sm" onClick={onStop}>
          Stop
        </Button>
      )}
      {reviewer !== undefined && (
        <Button variant="outline" size="sm" onClick={onAskNow}>
          {ask}
        </Button>
      )}
    </div>
  );
}

/** `tell` changes nothing until the owner says so. `fix` fixes what is clear and asks about the rest. */
export type FirstPassMode = "tell" | "fix";

export interface FirstPassPillProps {
  state: FirstPassState;
  mode: FirstPassMode;
  onModeChange?: (mode: FirstPassMode) => void;
  reviewer?: string;
  onAskNow?: () => void;
  onStop?: () => void;
  /** never in this session again */
  onNever?: () => void;
}

/** In the strip while the first pass runs: what it may do in this session, and how to be without it. */
export function FirstPassPill({
  state,
  mode,
  onModeChange,
  reviewer,
  onAskNow,
  onStop,
  onNever,
}: FirstPassPillProps) {
  const checking = state.kind === "checking";
  return (
    <StatusPill
      label="First pass"
      dot={checking ? "working" : "waiting"}
      words={
        checking
          ? "Checking first"
          : state.kind === "for-you"
            ? `${state.yours} for you`
            : "Needs you"
      }
    >
      <DropdownMenuGroup>
        <DropdownMenuLabel>What the first pass may do here</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(next: FirstPassMode) => onModeChange?.(next)}
        >
          <DropdownMenuRadioItem value="tell" className={cn(styles.item)}>
            <span className={styles.words}>
              <span>Only tell me</span>
              <span className={styles.quiet}>Nothing changes until you say so</span>
            </span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="fix" className={cn(styles.item)}>
            <span className={styles.words}>
              <span>Fix what is clear</span>
              <span className={styles.quiet}>And ask me about the rest</span>
            </span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      {reviewer !== undefined && (
        <DropdownMenuItem className={cn(styles.item)} onClick={onAskNow}>
          <Icon icon={Forward} />
          <span className={styles.words}>
            <span>Ask {reviewer} now</span>
            <span className={styles.quiet}>Without waiting for it</span>
          </span>
        </DropdownMenuItem>
      )}
      {checking && (
        <DropdownMenuItem className={cn(styles.item)} onClick={onStop}>
          <Icon icon={Stop} />
          <span className={styles.words}>
            <span>Stop checking</span>
            <span className={styles.quiet}>What it found so far stays</span>
          </span>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={onNever}>
        <Icon icon={Hide} />
        Do not check this session again
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <p className={styles.note}>
        <Icon icon={Trust} />
        It cannot approve, resolve a comment or open a pull request.
      </p>
    </StatusPill>
  );
}

/** What became of something it found. Undone and left ones stay in the list. */
export type FindingState = "fixing" | "next" | "fixed" | "undone" | "left";

export interface Finding {
  id: string;
  /** what is wrong, in a sentence: "A lost answer could charge someone twice" */
  title: string;
  state: FindingState;
  /** what was done, or is being done: "One key for all attempts" */
  about?: string;
  /** "retry.ts 8" */
  where: string;
}

const FINDING: Record<
  FindingState,
  { words: string; icon?: IconComponent; dot?: StatusDotState; about?: string }
> = {
  fixing: { words: "Being fixed", dot: "working" },
  next: { words: "Waiting", dot: "idle", about: "Next" },
  fixed: { words: "Fixed", icon: Ready },
  undone: { words: "Undone", icon: Close, about: "You undid the fix" },
  left: { words: "Left as it is", icon: Unsure, about: "Left for the reviewer" },
};

export interface FindingsProps {
  /** `found` while it reads, which only the owner sees, and `fixed` afterwards */
  kind: "found" | "fixed" | "all";
  findings: readonly Finding[];
  /** while it reads: how far it is */
  progress?: { read: number; of: number };
  /** goes to the place in Changes */
  onOpen?: (id: string) => void;
  onUndoAll?: () => void;
}

const HEADING = { found: "Found so far", fixed: "Fixed", all: "What it found" } as const;

/** What the first pass found, in the Comments tab: each with its state, what was done and where. */
export function Findings({ kind, findings, progress, onOpen, onUndoAll }: FindingsProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-slot="findings" className={styles.stack}>
      <div className={styles.top}>
        <h2 id={id} className={styles.title}>
          {HEADING[kind]}
        </h2>
        {kind === "found" && <span className={styles.quiet}>Only you can see these</span>}
        {kind === "fixed" && onUndoAll && findings.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onUndoAll}>
            Undo all
          </Button>
        )}
      </div>
      <Card className={cn(styles.card)}>
        {findings.length === 0 ? (
          <EmptyState illustration="clear" mark={false} size="panel" title="Nothing found so far">
            {progress && `${progress.read} of ${progress.of} files read. `}
            Anything it finds shows here first, and only to you.
          </EmptyState>
        ) : (
          <ul className={styles.list}>
            {findings.map((finding) => {
              const state = FINDING[finding.state];
              return (
                <li key={finding.id} data-state={finding.state} className={styles.finding}>
                  <button type="button" className={styles.row} onClick={() => onOpen?.(finding.id)}>
                    {state.icon ? (
                      <Icon icon={state.icon} />
                    ) : (
                      <span className={styles.dot}>
                        <StatusDot state={state.dot ?? "idle"} />
                      </span>
                    )}
                    <span className={styles.words}>
                      <span>
                        <span className={styles.srOnly}>{state.words}: </span>
                        {finding.title}
                      </span>
                      <span className={styles.quiet}>{finding.about ?? state.about}</span>
                    </span>
                    <span className={styles.where}>{finding.where}</span>
                    <Icon icon={Submenu} size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}

export interface FindingChoiceProps {
  /** what is wrong: "The checkout page gives up before the last retry" */
  title: string;
  /** "PayButton.tsx 31" */
  where: string;
  /** why it is a choice, in a sentence or two */
  children: ReactNode;
  /** the ways to settle it, the one it would choose first */
  options: readonly { id: string; label: string; about: string }[];
  onUse?: (id: string) => void;
  /** says something else in the message box */
  onAnswer?: () => void;
}

/** Something only the owner can decide, with the answers laid out. Nothing is changed before that. */
export function FindingChoice({
  title,
  where,
  children,
  options,
  onUse,
  onAnswer,
}: FindingChoiceProps) {
  const id = useId();
  const [chosen, setChosen] = useState(options[0]?.id ?? "");
  return (
    <Card role="group" aria-labelledby={id} data-slot="finding-choice" className={cn(styles.card)}>
      <div className={styles.choice}>
        <div className={styles.top}>
          <h3 id={id} className={styles.name}>
            {title}
          </h3>
          <span className={styles.quiet}>{where}</span>
        </div>
        <p className={styles.body}>{children}</p>
        <RadioGroup aria-labelledby={id} value={chosen} onValueChange={setChosen}>
          {options.map((option) => (
            <label key={option.id} className={styles.option}>
              <RadioGroupItem value={option.id} />
              <span className={styles.words}>
                <span className={styles.name}>{option.label}</span>
                <span className={styles.quiet}>{option.about}</span>
              </span>
            </label>
          ))}
        </RadioGroup>
      </div>
      <div className={styles.foot}>
        <Button variant="ghost" size="sm" onClick={onAnswer}>
          Answer in words
        </Button>
        <Button size="sm" onClick={() => onUse?.(chosen)}>
          Use this
        </Button>
      </div>
    </Card>
  );
}

export interface NotCheckedFirstProps {
  /** the session's owner: "Sam" */
  owner: string;
  onAsk?: () => void;
}

/** For a reviewer: there was no first pass, and one can be asked for. */
export function NotCheckedFirst({ owner, onAsk }: NotCheckedFirstProps) {
  return (
    <EmptyState
      illustration="brief"
      size="panel"
      title="Not checked first"
      actions={
        <Button variant="outline" size="sm" onClick={onAsk}>
          Ask {owner} to check it
        </Button>
      }
    >
      {owner} asked straight away. You can ask for a check, or read it yourself.
    </EmptyState>
  );
}
