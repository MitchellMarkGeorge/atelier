import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
import { Field, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Busy,
  Check,
  Close,
  Hide,
  OnlyYou,
  Problem,
  Reveal,
  type IconComponent,
} from "../Icon/icons.ts";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../InputGroup/index.ts";
import { Mark } from "../Mark/index.ts";
import { RadioGroup, RadioGroupItem } from "../RadioGroup/index.ts";
import styles from "./YourAgents.module.css";

export interface SetupLayoutProps extends Omit<ComponentProps<"main">, "children"> {
  heading: string;
  /** one sentence: on YourAgents, whether it is ready and who pays */
  lead?: ReactNode;
  children?: ReactNode;
  /** at the left of the foot. The first screen after the welcome has one, and later launches do not */
  onBack?: () => void;
  /** at the right of the foot: "Not now" when something is missing, then the primary button */
  actions?: ReactNode;
  /** one line on what leaves the computer */
  footnote?: ReactNode;
  /** the right half: an `AgentConnection`. In a narrow window it goes */
  picture?: ReactNode;
}

/**
 * The layout the account, your agents and signing in share: the words in a column that starts
 * in the same place on every screen, and a picture beside it. Screens change in place, and one
 * that changes by itself has its new heading read out.
 */
export function SetupLayout({
  heading,
  lead,
  children,
  onBack,
  actions,
  footnote,
  picture,
  className,
  ...props
}: SetupLayoutProps) {
  const [announcement, setAnnouncement] = useState("");
  const shown = useRef(heading);
  useEffect(() => {
    if (shown.current !== heading) setAnnouncement(heading);
    shown.current = heading;
  }, [heading]);
  return (
    <div data-slot="setup-layout" className={styles.window}>
      <div className={styles.halves}>
        <main className={cn(styles.words, className)} {...props}>
          <Mark size={32} />
          <h1 className={styles.heading}>{heading}</h1>
          {lead !== undefined && <p className={styles.lead}>{lead}</p>}
          {children}
          <div className={styles.foot}>
            {onBack && (
              <Button variant="ghost" onClick={onBack}>
                Back
              </Button>
            )}
            <span className={styles.spacer} />
            {actions}
          </div>
          {footnote !== undefined && (
            <p className={styles.footnote}>
              <Icon icon={OnlyYou} size={14} />
              <span>{footnote}</span>
            </p>
          )}
        </main>
        {picture !== undefined && <div className={styles.picture}>{picture}</div>}
      </div>
      <span aria-live="polite" className={styles.srOnly}>
        {announcement}
      </span>
    </div>
  );
}

/** Rows on one card: "On this Mac". */
export function SetupCard({ className, ...props }: ComponentProps<typeof Card>) {
  return (
    <Card data-slot="setup-card" role="group" className={cn(styles.card, className)} {...props} />
  );
}

const TONE: Record<
  SetupTone,
  { variant: ComponentProps<typeof Badge>["variant"]; icon?: IconComponent }
> = {
  ok: { variant: "success", icon: Check },
  busy: { variant: "secondary", icon: Busy },
  attention: { variant: "warning", icon: Problem },
  broken: { variant: "danger", icon: Close },
  quiet: { variant: "secondary" },
};
export type SetupTone = "ok" | "busy" | "attention" | "broken" | "quiet";

export interface SetupRowProps {
  /** an `AgentMark`, or an icon in a tile */
  mark: ReactNode;
  /** "Claude", "Claude account" */
  name: string;
  /** the program's path and version, or who pays */
  detail?: ReactNode;
  /** its state: an icon and a word. "Installed", "Signed in", "Coming next" */
  state?: {
    tone: SetupTone;
    label: string;
    /** in place of the tone's own */ icon?: IconComponent;
  };
  /** Change, Install, Stop */
  action?: ReactNode;
  /** under the row: what the agent reports about its account */
  children?: ReactNode;
}

/** One thing on this computer: the agent's program, its account, or an agent that comes next. */
export function SetupRow({ mark, name, detail, state, action, children }: SetupRowProps) {
  const tone = state && TONE[state.tone];
  const icon = state?.icon ?? tone?.icon;
  return (
    <div data-slot="setup-row" className={styles.row}>
      <span className={styles.tile}>{mark}</span>
      <span className={styles.text}>
        <span className={styles.name}>{name}</span>
        {detail !== undefined && <span className={styles.detail}>{detail}</span>}
      </span>
      <span className={styles.end}>
        {state && tone && (
          <Badge variant={tone.variant} data-tone={state.tone} className={styles.state}>
            {icon && <Icon icon={icon} />}
            {state.label}
          </Badge>
        )}
        {action}
      </span>
      {children !== undefined && <div className={styles.more}>{children}</div>}
    </div>
  );
}

export interface AccountFactsProps {
  /** what Claude Code reports, in plain words. One it does not report is left out */
  facts: readonly { label: string; value: string }[];
}

/** What the agent reports about its account: Email, Organization, Signed in until. */
export function AccountFacts({ facts }: AccountFactsProps) {
  return (
    <dl className={styles.facts}>
      {facts.map((fact) => (
        <div key={fact.label} className={styles.fact}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface SignInMethodsProps {
  /** the ways the agent offers, in its order */
  methods: readonly { value: string; label: string; description: string }[];
  value: string;
  onValueChange?: (value: string) => void;
}

/** The ways the agent itself offers to sign in, as cards to choose from. */
export function SignInMethods({ methods, value, onValueChange }: SignInMethodsProps) {
  return (
    <RadioGroup
      aria-label="How to sign in"
      value={value}
      onValueChange={(next: string) => onValueChange?.(next)}
      className={styles.methods}
    >
      {methods.map((method) => (
        <label key={method.value} className={styles.method}>
          <RadioGroupItem value={method.value} />
          <span className={styles.text}>
            <span className={styles.name}>{method.label}</span>
            <span className={styles.detail}>{method.description}</span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

export interface ApiKeyFormProps {
  /** `rejected` and `out-of-credit` come from the test every key gets before it is saved */
  state?: "needed" | "checking" | "rejected" | "out-of-credit";
  /** what went wrong, in the provider's words */
  error?: string;
  onSubmit?: (key: string) => void;
  /** the form's id, for a button elsewhere that sends it (`<Button type="submit" form={id}>`) */
  id?: string;
}

/**
 * An API key in place of a plan. The field is hidden until it is revealed, and the key is
 * tested with one small request before it is called working and kept in the keychain.
 */
export function ApiKeyForm({ state = "needed", error, onSubmit, id }: ApiKeyFormProps) {
  const [key, setKey] = useState("");
  const [revealed, setRevealed] = useState(false);
  const wrong = state === "rejected" || state === "out-of-credit";
  return (
    <form
      id={id}
      aria-label="API key"
      onSubmit={(event) => {
        event.preventDefault();
        if (key.trim() !== "" && state !== "checking") onSubmit?.(key.trim());
      }}
    >
      <Field invalid={wrong}>
        <FieldLabel>API key</FieldLabel>
        <InputGroup>
          <InputGroupInput
            type={revealed ? "text" : "password"}
            value={key}
            autoComplete="off"
            spellCheck={false}
            readOnly={state === "checking"}
            onChange={(event) => setKey(event.target.value)}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              aria-label={revealed ? "Hide the key" : "Show the key"}
              aria-pressed={revealed}
              onClick={() => setRevealed(!revealed)}
            >
              <Icon icon={revealed ? Hide : Reveal} />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        {wrong ? (
          <FieldError>
            {error ??
              (state === "rejected"
                ? "This key was rejected. Check that all of it was pasted."
                : "This key works, but its account is out of credit.")}
          </FieldError>
        ) : (
          <FieldDescription aria-live="polite">
            {state === "checking"
              ? "Testing it with one small request…"
              : "It is tested first, then kept in this computer’s keychain. Atelier’s servers never see it."}
          </FieldDescription>
        )}
      </Field>
    </form>
  );
}
