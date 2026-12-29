import {
  createContext,
  use,
  useId,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Close, Stop } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import styles from "./HeldApproval.module.css";

const TitleId = createContext<string | undefined>(undefined);

export interface HeldApprovalProps extends ComponentProps<"section"> {
  /**
   * How its arrival is announced: assertively to the owner, who must act, and politely to
   * everyone else.
   */
  announce?: "assertive" | "polite";
}

/**
 * Anything the agent needs from a person before it can go on: permission for an action, or an
 * answer to a question. A card in normal chrome, directly above the composer: `card`, an
 * `input` outline, `radius-lg`, `shadow-lifted`. No tint, no hand icon, no state dot. Inside it
 * go a header, a body and a footer; a long body scrolls while the title and buttons stay. Put
 * it in a `Fold`: it then rises over the composer, which both is noticed and keeps a click
 * meant for the composer off its buttons, and it folds away when it is answered.
 */
export function HeldApproval({
  announce = "assertive",
  className,
  children,
  ...props
}: HeldApprovalProps) {
  const titleId = useId();
  return (
    <TitleId value={titleId}>
      <section
        data-slot="held-approval"
        role="group"
        aria-labelledby={titleId}
        aria-live={announce}
        className={cn(styles.card, className)}
        {...props}
      >
        {children}
      </section>
    </TitleId>
  );
}

/** The title, with the trust class chip at its right. */
export function HeldApprovalHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="held-approval-header" className={cn(styles.header, className)} {...props} />
  );
}

/** What is wanted: "Claude wants to run a command", "Waiting for you: push to origin". */
export function HeldApprovalTitle({ className, ...props }: ComponentProps<"h2">) {
  const id = use(TitleId);
  return (
    <h2
      id={id}
      data-slot="held-approval-title"
      className={cn(styles.title, className)}
      {...props}
    />
  );
}

/** Whose words led here, the command, and why it is held. Past the card's limit it scrolls. */
export function HeldApprovalBody({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="held-approval-body" className={cn(styles.body, className)} {...props} />;
}

/** A line saying where the request came from: someone's prompt or suggestion, or a subagent. */
export function HeldApprovalOrigin({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="held-approval-origin" className={cn(styles.origin, className)} {...props} />
  );
}

/** The exact command or tool input, as text that can be selected. It runs exactly as shown. */
export function HeldApprovalCommand({ className, ...props }: ComponentProps<"pre">) {
  return (
    // a long command scrolls sideways, so the keyboard must be able to reach it
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <pre
      data-slot="held-approval-command"
      role="group"
      aria-label="Command"
      tabIndex={0}
      className={cn(styles.command, className)}
      {...props}
    />
  );
}

/** One sentence on why it is held, or what happened to it. */
export function HeldApprovalReason({ className, ...props }: ComponentProps<"p">) {
  return <p data-slot="held-approval-reason" className={cn(styles.reason, className)} {...props} />;
}

/** What will be sent to a tool, as labels and values. */
export function HeldApprovalFields({ className, ...props }: ComponentProps<"dl">) {
  return (
    <dl data-slot="held-approval-fields" className={cn(styles.fields, className)} {...props} />
  );
}

/** The actions. The first is the one that lets the agent go on. */
export function HeldApprovalFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="held-approval-footer" className={cn(styles.footer, className)} {...props} />
  );
}

/** Under the actions, on `muted`: what the first of them does, or what is safe whatever is chosen. */
export function HeldApprovalPromise({ className, ...props }: ComponentProps<"p">) {
  return (
    <p data-slot="held-approval-promise" className={cn(styles.promise, className)} {...props} />
  );
}

// Pressing an option's number chooses it, while focus is in the list.
function chooseByNumber(event: KeyboardEvent<HTMLDivElement>) {
  const index = Number(event.key);
  if (!Number.isInteger(index) || index < 1) return;
  const radios = event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
  radios[index - 1]?.click();
  radios[index - 1]?.focus();
}

/**
 * A question's answers, as flat rows: two to four options, each with a radio and a number
 * key. Pressing its number chooses an option while focus is in the list.
 */
export function HeldApprovalOptions<Value>({
  className,
  onKeyDown,
  children,
  ...props
}: RadioGroupPrimitive.Props<Value>) {
  const titleId = use(TitleId);
  return (
    <RadioGroupPrimitive
      data-slot="held-approval-options"
      aria-labelledby={titleId}
      className={mergeClassName(styles.options, className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        chooseByNumber(event);
      }}
      {...props}
    >
      {children}
    </RadioGroupPrimitive>
  );
}

export interface HeldApprovalOptionProps<Value> extends Omit<
  RadioPrimitive.Root.Props<Value>,
  "children"
> {
  /** the option's place in the list, which is also its key */
  number: number;
  /** a few quiet words under the option */
  description?: ReactNode;
  children: ReactNode;
}

/** One answer. The chosen one sits on `muted`. */
export function HeldApprovalOption<Value>({
  number,
  description,
  children,
  className,
  ...props
}: HeldApprovalOptionProps<Value>) {
  return (
    <label data-slot="held-approval-option" className={styles.option}>
      <RadioPrimitive.Root className={mergeClassName(styles.radio, className)} {...props}>
        <RadioPrimitive.Indicator className={styles.dot} />
      </RadioPrimitive.Root>
      <span className={styles.optionText}>
        {children}
        {description !== undefined && (
          <span className={styles.optionDescription}>{description}</span>
        )}
      </span>
      <Kbd aria-hidden>{String(number)}</Kbd>
    </label>
  );
}

const OUTCOME = { approved: Check, refused: Close, expired: Stop } as const;

export interface HeldApprovalReceiptProps extends Omit<ComponentProps<"div">, "children"> {
  outcome: keyof typeof OUTCOME;
  /** who decided and what: "Sam approved" */
  decision: string;
  /** what the request was for: "push to origin" */
  action: string;
  /** when: "10:32" */
  time?: string;
}

/** A decided request, as the one line it leaves in the thread: who decided, what, when. */
export function HeldApprovalReceipt({
  outcome,
  decision,
  action,
  time,
  className,
  ...props
}: HeldApprovalReceiptProps) {
  return (
    <div
      data-slot="held-approval-receipt"
      data-outcome={outcome}
      className={cn(styles.receipt, className)}
      {...props}
    >
      <span className={styles.outcome}>
        <Icon icon={OUTCOME[outcome]} size={14} />
      </span>
      <span className={styles.receiptText}>
        <strong className={styles.decision}>{decision}</strong> {action}
      </span>
      {time !== undefined && <span className={styles.receiptTime}>{time}</span>}
    </div>
  );
}
