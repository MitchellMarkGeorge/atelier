import { useId, useState, type ReactElement, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge, type BadgeVariant } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../Dialog/index.ts";
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel } from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Check,
  Comments,
  OnlyYou,
  Regenerate,
  RollBack,
  Submenu,
  type IconComponent,
} from "../Icon/icons.ts";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "../Popover/index.ts";
import { RadioGroup, RadioGroupItem } from "../RadioGroup/index.ts";
import { StatusPill } from "../StatusPill/index.ts";
import { Textarea } from "../Textarea/index.ts";
import { describeReview, type Reviewer, type ReviewProgress, type Verdict } from "./review.ts";
import styles from "./Review.module.css";

const SAYS: Record<Verdict, string> = {
  asked: "Nothing yet",
  changes: "Wants changes",
  commented: "Commented",
  approved: "Approved",
  "out-of-date": "Approved an earlier version",
};

export interface ReviewPillProps extends ReviewProgress {
  reviewers: readonly Reviewer[];
  /** opens what one of them wrote */
  onReviewer?: (name: string) => void;
  /** the rest of the menu, as `DropdownMenuItem`s: Ask someone else, Cancel the request */
  children?: ReactNode;
}

/**
 * Where the review stands, in the strip, for the owner. The worst news leads. Its menu has a
 * row for each reviewer. With nobody asked there is no pill.
 */
export function ReviewPill({
  reviewers,
  fixing = 0,
  fixed = 0,
  onReviewer,
  children,
}: ReviewPillProps) {
  const said = describeReview(reviewers, { fixing, fixed });
  if (!said) return null;
  return (
    <StatusPill label="Review" dot={said.dot} words={said.words} more={said.more}>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Review</DropdownMenuLabel>
        {reviewers.map((reviewer) => (
          <DropdownMenuItem key={reviewer.name} onClick={() => onReviewer?.(reviewer.name)}>
            <Avatar
              name={reviewer.name}
              size="sm"
              decorative
              {...(reviewer.presence === undefined ? {} : { presence: reviewer.presence })}
            />
            {reviewer.name}
            <span className={styles.says}>
              {SAYS[reviewer.verdict]}
              {reviewer.open ? ` · ${reviewer.open} open` : ""}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      {children}
    </StatusPill>
  );
}

export interface ReviewDraft {
  id: string;
  /** a comment by default; a suggested edit or a test run has its own */
  icon?: IconComponent;
  /** "retry.ts 7–8", "Test run" */
  place: string;
  /** its first words */
  text: string;
}

export interface SubmittedReview {
  verdict: "changes" | "approved" | "commented";
  /** on the whole change. Empty when they wrote none */
  note: string;
}

export interface ReviewActionsProps {
  /** whose session it is: "Sam" */
  owner: string;
  /** what the viewer has said already. `fixed`: they wanted changes, and those have come */
  said?: "nothing" | "changes" | "fixed" | "approved";
  /** what they have written and nobody else has seen */
  drafts?: readonly ReviewDraft[];
  /** "#4" */
  checkpoint: string;
  /** several repositories are approved together, and the words say so */
  repositories?: number;
  /** what is still open, said before someone approves: "Maya’s comment on PayButton.tsx" */
  stillOpen?: string;
  onSubmit?: (review: SubmittedReview) => void;
  onOpenDraft?: (id: string) => void;
  /** asks first: `DiscardDrafts` */
  onDiscard?: () => void;
  /** it is being sent */
  submitting?: boolean;
  /** it was not sent: why, and what to do */
  error?: string;
}

/**
 * A reviewer's verdict, at the right of the panel's strip, beside the code it is about. First
 * there is one button, which asks for a verdict and lists what will be seen. Once changes they
 * wanted have come, there are two: Changes still wanted, and Looks good.
 */
export function ReviewActions({
  owner,
  said = "nothing",
  drafts = [],
  checkpoint,
  repositories = 1,
  stillOpen,
  onSubmit,
  onOpenDraft,
  onDiscard,
  submitting = false,
  error,
}: ReviewActionsProps) {
  const form = {
    owner,
    drafts,
    checkpoint,
    repositories,
    submitting,
    ...(stillOpen === undefined ? {} : { stillOpen }),
    ...(onSubmit === undefined ? {} : { onSubmit }),
    ...(onOpenDraft === undefined ? {} : { onOpenDraft }),
    ...(onDiscard === undefined ? {} : { onDiscard }),
    ...(error === undefined ? {} : { error }),
  };
  const again = (words: string, dot: "waiting" | "done", more?: string) => (
    <StatusPill label="Your review" dot={dot} words={words} more={more}>
      <DropdownMenuItem
        onClick={() =>
          onSubmit?.({ verdict: said === "approved" ? "commented" : "approved", note: "" })
        }
      >
        {said === "approved" ? "Take back your approval" : "It looks good after all"}
      </DropdownMenuItem>
    </StatusPill>
  );
  return (
    <span className={styles.actions}>
      {drafts.length > 0 && (
        <span className={styles.drafts}>
          <Icon icon={OnlyYou} size={14} />
          {drafts.length} {drafts.length === 1 ? "draft" : "drafts"}
          <span className={styles.srOnly}>, only you can see them</span>
        </span>
      )}
      {said === "changes" && drafts.length === 0 && again("You want changes", "waiting")}
      {said === "approved" && drafts.length === 0 && again("You approved", "done", checkpoint)}
      {said === "fixed" ? (
        <>
          <VerdictPopover
            {...form}
            only="changes"
            trigger={
              <Button variant="outline" size="sm">
                Changes still wanted
              </Button>
            }
          />
          <VerdictPopover
            {...form}
            only="approved"
            trigger={
              <Button size="sm">
                <Icon icon={Check} />
                Looks good
              </Button>
            }
          />
        </>
      ) : (
        (said === "nothing" || drafts.length > 0) && (
          <VerdictPopover
            {...form}
            trigger={
              <Button size="sm" variant={drafts.length > 0 ? "default" : "outline"}>
                Submit review
              </Button>
            }
          />
        )
      )}
    </span>
  );
}

function VerdictPopover({
  trigger,
  only,
  owner,
  drafts,
  checkpoint,
  repositories,
  stillOpen,
  onSubmit,
  onOpenDraft,
  onDiscard,
  submitting,
  error,
}: Omit<ReviewActionsProps, "said"> &
  Required<Pick<ReviewActionsProps, "drafts" | "repositories" | "submitting">> & {
    trigger: ReactElement;
    /** the button that opened it has said which */
    only?: "changes" | "approved";
  }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<SubmittedReview["verdict"]>("changes");
  const [note, setNote] = useState("");
  const draftsId = useId();
  const verdict = only ?? chosen;
  const code =
    repositories === 1
      ? "The code"
      : repositories === 2
        ? "Both repositories"
        : `All ${repositories} repositories`;
  const approves = `${code}, as ${repositories > 1 ? "they are" : "it is"} at checkpoint ${checkpoint}`;
  const count = `${drafts.length} ${drafts.length === 1 ? "comment" : "comments"}`;
  // a verdict that wants something has to say what
  const says = verdict === "approved" || drafts.length > 0 || note.trim() !== "";
  const title =
    only === "approved"
      ? "Say it looks good"
      : only === "changes"
        ? "Say what is still wanted"
        : "Submit your review";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="end" className={cn(styles.popover)}>
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
          <PopoverDescription>
            {only === "approved"
              ? `${approves}. If files change after this, your approval shows as out of date.`
              : `${owner} gets one message with everything in it.`}
          </PopoverDescription>
        </PopoverHeader>
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            if (says && !submitting) onSubmit?.({ verdict, note: note.trim() });
          }}
        >
          {only === undefined && (
            <RadioGroup
              aria-label="Your verdict"
              value={chosen}
              onValueChange={(next: SubmittedReview["verdict"]) => setChosen(next)}
              className={styles.verdicts}
            >
              {(
                [
                  ["changes", "Changes wanted", "Stays on the session until you review again"],
                  ["approved", "Looks good", approves],
                  ["commented", "Comment only", "Notes, without a verdict"],
                ] as const
              ).map(([value, label, about]) => (
                <label key={value} className={styles.verdict}>
                  <RadioGroupItem value={value} />
                  <span className={styles.words}>
                    <span className={styles.label}>{label}</span>
                    <span className={styles.quiet}>{about}</span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          )}
          <Textarea
            aria-label="A word on the whole change"
            placeholder={
              only === undefined ? "A word on the whole change, if you like" : `A word for ${owner}`
            }
            rows={2}
            value={note}
            readOnly={submitting}
            onChange={(event) => setNote(event.target.value)}
          />
          {drafts.length > 0 && (
            <div className={styles.group}>
              <span id={draftsId} className={styles.quiet}>
                {drafts.length === 1
                  ? "1 draft everyone will see"
                  : `${drafts.length} drafts everyone will see`}
              </span>
              <ul aria-labelledby={draftsId} className={styles.list}>
                {drafts.map((draft) => (
                  <li key={draft.id}>
                    <button
                      type="button"
                      className={styles.draft}
                      onClick={() => {
                        setOpen(false);
                        onOpenDraft?.(draft.id);
                      }}
                    >
                      <Icon icon={draft.icon ?? Comments} size={14} />
                      <span className={styles.quiet}>{draft.place}</span>
                      <span className={styles.text}>{draft.text}</span>
                      <Icon icon={Submenu} size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {verdict === "approved" && stillOpen !== undefined && (
            <p className={styles.open}>
              <Icon icon={Comments} size={14} />
              {stillOpen} is still open. The summary will say so.
            </p>
          )}
          {error !== undefined && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.foot}>
            {drafts.length > 0 && onDiscard ? (
              <Button variant="ghost" size="sm" onClick={onDiscard}>
                Discard drafts…
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            )}
            <Button type="submit" size="sm" busy={submitting} disabled={!says}>
              {submitting
                ? "Submitting"
                : verdict === "approved"
                  ? "Looks good"
                  : drafts.length > 0
                    ? `Submit ${count}`
                    : "Submit review"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export interface DiscardDraftsProps {
  open: boolean;
  count: number;
  onDiscard?: () => void;
  onCancel?: () => void;
}

/** Throwing away what was written and nobody has seen. */
export function DiscardDrafts({ open, count, onDiscard, onCancel }: DiscardDraftsProps) {
  const what = count === 1 ? "draft" : `${count} drafts`;
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard your {what}?</AlertDialogTitle>
          <AlertDialogDescription>
            Nobody else has seen {count === 1 ? "it" : "them"}, and {count === 1 ? "it" : "they"}{" "}
            cannot be brought back.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="ghost" onClick={onCancel}>
            Keep {count === 1 ? "it" : "them"}
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Discard {what}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface ReviewRecordProps {
  reviewer: { name: string; presence?: AvatarProps["presence"] };
  verdict: SubmittedReview["verdict"];
  comments?: number;
  /** "#6", when they approved */
  checkpoint?: string;
  /** they have said something else since: "10:47" */
  replaced?: string;
  /** the code they approved is gone */
  rolledBack?: boolean;
  /** opens it. Left out, it is not pressed */
  onOpen?: () => void;
}

const RECORD: Record<
  SubmittedReview["verdict"],
  { word: string; variant: BadgeVariant; icon: IconComponent }
> = {
  changes: { word: "Changes wanted", variant: "warning", icon: Regenerate },
  approved: { word: "Looks good", variant: "success", icon: Check },
  commented: { word: "Comments", variant: "secondary", icon: Comments },
};

/** What a review leaves in the conversation: who, what they said, and whether it still counts. */
export function ReviewRecord({
  reviewer,
  verdict,
  comments = 0,
  checkpoint,
  replaced,
  rolledBack = false,
  onOpen,
}: ReviewRecordProps) {
  const { word, variant, icon } = RECORD[verdict];
  const content = (
    <>
      <Avatar
        name={reviewer.name}
        size="sm"
        decorative
        {...(reviewer.presence === undefined ? {} : { presence: reviewer.presence })}
      />
      <span className={styles.recordWords}>
        <strong>{reviewer.name.split(" ")[0]}</strong>{" "}
        {verdict === "approved" && checkpoint !== undefined
          ? `approved at checkpoint ${checkpoint}`
          : "submitted a review"}
        {comments > 0 && ` · ${comments} ${comments === 1 ? "comment" : "comments"}`}
      </span>
      {replaced !== undefined || rolledBack ? (
        <Badge variant="secondary">
          {rolledBack && <Icon icon={RollBack} />}
          {rolledBack ? "Rolled back" : `Replaced at ${replaced}`}
        </Badge>
      ) : (
        <Badge variant={variant}>
          <Icon icon={icon} />
          {word}
        </Badge>
      )}
    </>
  );
  return onOpen ? (
    <button type="button" data-slot="review-record" className={styles.record} onClick={onOpen}>
      {content}
    </button>
  ) : (
    <div data-slot="review-record" className={styles.record}>
      {content}
    </div>
  );
}
