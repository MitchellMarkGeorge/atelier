import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../Alert/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Button } from "../Button/index.ts";
import { Checkbox } from "../Checkbox/index.ts";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../Dialog/index.ts";
import { Field, FieldError, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Changes,
  Email,
  Plan,
  Problem,
  Search,
  Thinking,
  Trust,
  TrustAsk,
  type IconComponent,
} from "../Icon/icons.ts";
import { InputGroup, InputGroupAddon, InputGroupInput } from "../InputGroup/index.ts";
import { Switch } from "../Switch/index.ts";
import { Textarea } from "../Textarea/index.ts";
import styles from "./Review.module.css";

export interface ReviewCandidate {
  id: string;
  name: string;
  presence?: AvatarProps["presence"];
  /** "here now", "away", or for someone who is not in the session, "gets an invitation" */
  note?: string;
}

export interface RequestReviewProps {
  open: boolean;
  /** the people in the session, then others as they are looked for */
  people: readonly ReviewCandidate[];
  /** what was typed, to look for people who are not in the session */
  onSearch?: (text: string) => void;
  /** when the Summary was written: "10:23". Left out, there is none yet */
  summaryWritten?: string;
  /** the agent, which writes it: "Claude" */
  agent: string;
  onReadSummary?: () => void;
  /** offers that the pull request waits for their approval */
  canRequire?: boolean;
  /**
   * offers the first pass before anyone is asked, on or off as the person usually has it. Left
   * out, there is none
   */
  checkFirst?: boolean;
  onAsk?: (request: {
    people: string[];
    note: string;
    require: boolean;
    /** only when it was offered */
    check?: boolean;
  }) => void;
  onCancel?: () => void;
  /** the request is on its way */
  asking?: boolean;
  /** it was not sent: why, and what to do */
  error?: string;
  /** a `ReviewNotice`, such as someone who has looked at all of it already */
  notice?: ReactNode;
}

/**
 * Asks people to review: who, what to look at, and the Summary they will read first. The
 * button names them. The agent brings the Summary up to date when they are asked.
 */
export function RequestReview({ open, onCancel, ...props }: RequestReviewProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
    >
      <DialogContent className={cn(styles.dialog)}>
        {/* inside, so that it is empty when it is opened again */}
        <Request {...props} />
      </DialogContent>
    </Dialog>
  );
}

const first = (name: string) => name.split(" ")[0] ?? name;

function Request({
  people,
  onSearch,
  summaryWritten,
  agent,
  onReadSummary,
  canRequire = false,
  checkFirst,
  onAsk,
  asking = false,
  error,
  notice,
}: Omit<RequestReviewProps, "open" | "onCancel">) {
  const [text, setText] = useState("");
  // kept whole, since someone who was found by searching leaves the list when it changes
  const [chosen, setChosen] = useState<readonly ReviewCandidate[]>([]);
  const [note, setNote] = useState("");
  const [require, setRequire] = useState(false);
  const [check, setCheck] = useState(checkFirst ?? false);
  const wanted = text.trim().toLowerCase();
  const shown = [
    ...chosen.filter((person) => !people.some((item) => item.id === person.id)),
    ...people.filter(
      (person) =>
        person.name.toLowerCase().includes(wanted) || chosen.some((item) => item.id === person.id),
    ),
  ];
  const [only] = chosen;
  const who = chosen.length === 1 && only ? first(only.name) : `${chosen.length} people`;
  const label =
    only === undefined
      ? "Ask for a review"
      : check
        ? `Check, then ask ${who}`
        : `Ask ${who} to review`;
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (chosen.length > 0 && !asking) {
          onAsk?.({
            people: chosen.map((person) => person.id),
            note: note.trim(),
            require,
            ...(checkFirst === undefined ? {} : { check }),
          });
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>Ask for a review</DialogTitle>
      </DialogHeader>
      <div className={styles.group}>
        <InputGroup>
          <InputGroupAddon>
            <Icon icon={Search} />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="Name, email or GitHub username"
            placeholder="Name, email or GitHub username"
            value={text}
            autoComplete="off"
            onChange={(event) => {
              setText(event.target.value);
              onSearch?.(event.target.value.trim());
            }}
          />
        </InputGroup>
        {shown.length === 0 ? (
          <p role="status" className={styles.none}>
            Nobody by that name. Type a whole email address to invite someone.
          </p>
        ) : (
          <ul aria-label="People" className={styles.people}>
            {shown.map((person) => (
              <li key={person.id}>
                <label className={styles.person}>
                  <Checkbox
                    checked={chosen.some((item) => item.id === person.id)}
                    onCheckedChange={(checked) =>
                      setChosen(
                        checked
                          ? [...chosen, person]
                          : chosen.filter((item) => item.id !== person.id),
                      )
                    }
                  />
                  <Avatar
                    name={person.name}
                    decorative
                    {...(person.presence === undefined ? {} : { presence: person.presence })}
                  />
                  <span className={styles.label}>{person.name}</span>
                  {person.note !== undefined && <span className={styles.quiet}>{person.note}</span>}
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      {notice}
      <Field>
        <FieldLabel>What should they look at?</FieldLabel>
        <Textarea
          rows={2}
          value={note}
          placeholder="The part you are least sure of"
          onChange={(event) => setNote(event.target.value)}
        />
      </Field>
      <div className={styles.rows}>
        {checkFirst !== undefined && (
          <label className={styles.row}>
            <Icon icon={Thinking} />
            <span className={styles.words}>
              <span className={styles.label}>Check it first</span>
              <span className={styles.quiet}>
                A fresh agent reads the change before {chosen.length === 1 ? who : "they"}{" "}
                {chosen.length === 1 ? "does" : "do"} and fixes what is clear. It runs on your
                account.
              </span>
            </span>
            <Switch checked={check} onCheckedChange={setCheck} />
          </label>
        )}
        <div className={styles.row}>
          <Icon icon={Plan} />
          <span className={styles.words}>
            <span className={styles.label}>The summary they read first</span>
            <span className={styles.quiet}>
              {summaryWritten === undefined
                ? `${agent} writes it when you ask.`
                : `Written ${summaryWritten}. ${agent} brings it up to date when you ask.`}
            </span>
          </span>
          {summaryWritten !== undefined && onReadSummary && (
            <Button variant="ghost" size="sm" onClick={onReadSummary}>
              Read and edit
            </Button>
          )}
        </div>
        {canRequire && (
          <label className={styles.row}>
            <Icon icon={Trust} />
            <span className={styles.words}>
              <span className={styles.label}>Require their approval</span>
              <span className={styles.quiet}>The pull request waits until they approve.</span>
            </span>
            <Switch checked={require} onCheckedChange={setRequire} />
          </label>
        )}
      </div>
      {error !== undefined && (
        <Field invalid>
          <FieldError>{error}</FieldError>
        </Field>
      )}
      <DialogFooter>
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" busy={asking} disabled={chosen.length === 0}>
          {asking ? "Asking" : label}
        </Button>
      </DialogFooter>
    </form>
  );
}

export type ReviewNoticeKind =
  /** nothing has changed, so there is nothing to ask about */
  | { kind: "nothing-yet" }
  /** they have looked at all of it. `since`: "10:38" */
  | { kind: "already-looked"; name: string; since: string }
  /** the agent could not write the Summary. `why`: "Anthropic stopped answering." */
  | { kind: "no-summary"; name: string; why: string }
  | { kind: "email-bounced"; address: string };

export interface ReviewNoticeProps {
  notice: ReviewNoticeKind;
  /** the buttons, if there is something to do: Try again, Copy link */
  children?: ReactNode;
}

const NOTICE: Record<ReviewNoticeKind["kind"], { icon: IconComponent; warns: boolean }> = {
  "nothing-yet": { icon: Changes, warns: false },
  "already-looked": { icon: TrustAsk, warns: false },
  "no-summary": { icon: Problem, warns: true },
  "email-bounced": { icon: Email, warns: true },
};

/** Something to know about a request, before it is sent or after. */
export function ReviewNotice({ notice, children }: ReviewNoticeProps) {
  let title: string;
  let detail: string;
  switch (notice.kind) {
    case "nothing-yet":
      title = "There is nothing to review yet";
      detail = "You can still ask someone to look at the plan. Mention them in the conversation.";
      break;
    case "already-looked":
      title = `${first(notice.name)} has already looked at everything here`;
      detail = `Nothing changed since ${notice.since}. Ask again only if you want a second opinion.`;
      break;
    case "no-summary":
      title = `${first(notice.name)} was asked without a summary`;
      detail = `${notice.why} The review works without it, and the summary can follow.`;
      break;
    default:
      title = `The email to ${notice.address} did not arrive`;
      detail = "Check the address, or send them the link yourself.";
  }
  const { icon, warns } = NOTICE[notice.kind];
  return (
    <Alert role="status" {...(warns ? { variant: "warning" as const } : {})}>
      <Icon icon={icon} />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{detail}</AlertDescription>
      {children !== undefined && <AlertAction beside>{children}</AlertAction>}
    </Alert>
  );
}
