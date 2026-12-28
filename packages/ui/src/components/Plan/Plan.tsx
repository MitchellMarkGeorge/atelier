import type { ComponentProps, ReactNode } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalTitle,
} from "../HeldApproval/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Expand, Rename, Todo } from "../Icon/icons.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./Plan.module.css";

export interface PlanItem {
  id: string;
  text: string;
  status: "done" | "current" | "todo";
  /** the agent changed this row mid-turn: it flashes once */
  changed?: boolean;
}

const STATUS_WORDS = { done: "done", current: "in progress", todo: "to do" } as const;

function progress(items: readonly PlanItem[]): string {
  const done = items.filter((item) => item.status === "done").length;
  return `${done} of ${items.length} done`;
}

export interface PlanChecklistProps extends Omit<ComponentProps<"ul">, "children"> {
  items: readonly PlanItem[];
}

/**
 * The agent's own list of what it intends to do: done rows are checked and quiet, the current
 * one has a dot and medium weight, the rest a dashed circle. Each row says its state in words.
 */
export function PlanChecklist({ items, className, ...props }: PlanChecklistProps) {
  return (
    <ul data-slot="plan-checklist" className={cn(styles.checklist, className)} {...props}>
      {items.map((item) => (
        <li
          key={item.id}
          data-status={item.status}
          data-changed={item.changed || undefined}
          className={styles.item}
        >
          <span className={styles.mark}>
            {item.status === "done" && <Icon icon={Check} size={14} />}
            {item.status === "current" && <StatusDot state="working" />}
            {item.status === "todo" && <Icon icon={Todo} size={14} />}
          </span>
          <span className={styles.text}>{item.text}</span>
          <span className={styles.srOnly}>, {STATUS_WORDS[item.status]}</span>
        </li>
      ))}
    </ul>
  );
}

export interface PlanProps extends Omit<Collapsible.Root.Props, "children"> {
  items: readonly PlanItem[];
}

/**
 * The plan as one line above the composer while a turn runs: "Plan · 2 of 5 done", then the
 * current step. It opens to the checklist. Hold it shut with `open={false}` while the output
 * pane shows the plan or a request is open. When the turn ends, stop rendering it. This is
 * the agent's list, not the people's queue.
 */
export function Plan({ items, className, ...props }: PlanProps) {
  const current = items.find((item) => item.status === "current");
  const step = current ? items.indexOf(current) + 1 : undefined;
  return (
    <Collapsible.Root data-slot="plan" className={cn(styles.plan, className)} {...props}>
      <Collapsible.Trigger className={styles.bar}>
        <span className={styles.strong}>Plan · {progress(items)}</span>
        <span className={styles.current}>{current?.text}</span>
        <span className={styles.chevron}>
          <Icon icon={Expand} size={14} />
        </span>
      </Collapsible.Trigger>
      <Collapsible.Panel className={styles.panel}>
        <PlanChecklist items={items} aria-label="Plan" className={styles.inBar} />
      </Collapsible.Panel>
      <span aria-live="polite" className={styles.srOnly}>
        {step !== undefined && `Step ${step} of ${items.length}`}
      </span>
    </Collapsible.Root>
  );
}

export interface PlanStep {
  id: string;
  text: string;
  /** the files the step touches */
  files?: readonly string[];
}

export interface PlanStepsProps extends Omit<ComponentProps<"ol">, "children"> {
  steps: readonly PlanStep[];
}

/** A proposal's steps, numbered, each with its files beneath. */
export function PlanSteps({ steps, className, ...props }: PlanStepsProps) {
  return (
    <ol data-slot="plan-steps" className={cn(styles.steps, className)} {...props}>
      {steps.map((step) => (
        <li key={step.id}>
          {step.text}
          {step.files?.map((file) => (
            <span key={file} className={styles.file}>
              {file}
            </span>
          ))}
        </li>
      ))}
    </ol>
  );
}

/** A proposal with more steps than this says how many, and its steps scroll. */
const LONG = 5;

export interface PlanProposalProps extends Omit<ComponentProps<"section">, "children" | "title"> {
  /** who proposes: "Claude proposes a plan" */
  title: string;
  steps: readonly PlanStep[];
  /** accepts the plan. Anyone with Edit trust can */
  onRun?: () => void;
  /** asks the agent to change it */
  onRevise?: () => void;
  /** opens the plan for editing by hand */
  onEdit?: () => void;
  /** what the agent may do next, as a picker: "Allow edits" */
  then?: ReactNode;
}

/**
 * A plan the agent proposes and waits on, as a card above the composer. A long proposal's
 * title gains the number of steps, and the steps scroll inside the card. It uses the same
 * surface as a held approval.
 */
export function PlanProposal({
  title,
  steps,
  onRun,
  onRevise,
  onEdit,
  then,
  className,
  ...props
}: PlanProposalProps) {
  const long = steps.length > LONG;
  return (
    <HeldApproval
      data-slot="plan-proposal"
      data-long={long || undefined}
      announce="polite"
      className={cn(styles.proposal, className)}
      {...props}
    >
      <HeldApprovalHeader>
        <HeldApprovalTitle>
          {title}
          {long && <span className={styles.count}>{steps.length} steps</span>}
        </HeldApprovalTitle>
        {onEdit && (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Icon icon={Rename} />
            Edit
          </Button>
        )}
      </HeldApprovalHeader>
      {/* a long list scrolls, so the keyboard must be able to reach it */}
      <HeldApprovalBody
        className={styles.body}
        {...(long ? { role: "region", "aria-label": "Steps", tabIndex: 0 } : {})}
      >
        <PlanSteps steps={steps} />
      </HeldApprovalBody>
      <HeldApprovalFooter className={styles.foot}>
        {onRun && <Button onClick={onRun}>Run this plan</Button>}
        {onRevise && (
          <Button variant="outline" onClick={onRevise}>
            Ask for changes
          </Button>
        )}
        {then !== undefined && (
          <span className={styles.then}>
            <span className={styles.thenLabel}>Then</span>
            {then}
          </span>
        )}
      </HeldApprovalFooter>
    </HeldApproval>
  );
}

export { progress as planProgress };
