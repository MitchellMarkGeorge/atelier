import { useId, useState, type ReactElement } from "react";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge, type BadgeVariant } from "../Badge/index.ts";
import { Button, IconButton } from "../Button/index.ts";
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
import { DropdownMenuItem } from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  AddPerson,
  Check,
  Close,
  Comments,
  OnlyYou,
  Regenerate,
  Rename,
  RollBack,
  Soon,
  Submenu,
  Trust,
  TrustAsk,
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
import { Switch } from "../Switch/index.ts";
import { Textarea } from "../Textarea/index.ts";
import { describeReview, type Reviewer, type ReviewProgress } from "./review.ts";
import styles from "./Review.module.css";

/** What a reviewer has done, and when. */
function whatTheyDid(reviewer: Reviewer): string {
  const at = reviewer.time === undefined ? "" : `, ${reviewer.time}`;
  switch (reviewer.verdict) {
    case "asked":
      return reviewer.time === undefined ? "Asked" : `Asked ${reviewer.time}`;
    case "changes":
      return `Wants changes${at}`;
    case "commented":
      return "Commented, no verdict";
    case "approved":
      return reviewer.checkpoint === undefined
        ? `Approved${at}`
        : `Approved at ${reviewer.checkpoint}${at}`;
    default: {
      const { turns = 0, since = 0 } = reviewer;
      const ago = turns > 0 ? ` ${turns} ${turns === 1 ? "turn" : "turns"} ago` : "";
      return since > 0
        ? `Approved${ago}. ${since} ${since === 1 ? "file" : "files"} changed since`
        : `Approved${ago}`;
    }
  }
}

function badgeFor(
  reviewer: Reviewer,
): { word: string; variant: BadgeVariant; icon?: IconComponent } | undefined {
  if (reviewer.verdict === "approved") return { word: "Current", variant: "success", icon: Check };
  if (reviewer.verdict === "out-of-date") {
    return { word: "Out of date", variant: "warning", icon: Soon };
  }
  if (reviewer.verdict === "changes") {
    return { word: "Changes wanted", variant: "warning", icon: Regenerate };
  }
  return reviewer.unasked === true ? { word: "Not asked", variant: "secondary" } : undefined;
}

export interface ReviewPillProps extends ReviewProgress {
  reviewers: readonly Reviewer[];
  /** comments that were resolved, said beside the ones that are open */
  resolved?: number;
  /** goes to the Comments tab */
  onComments?: () => void;
  /** opens `RequestReview` */
  onAskSomeone?: () => void;
  /** changes what they were asked to look at, while nobody has answered */
  onEditNote?: () => void;
  /** takes the request back from someone who has not answered */
  onCancel?: (name: string) => void;
  /** someone whose approval is out of date */
  onAskAgain?: (name: string) => void;
  /** the pull request waits for an approval. Shown only with `onRequiredChange` */
  required?: boolean;
  onRequiredChange?: (required: boolean) => void;
}

/**
 * Where the review stands, in the strip, for the owner. The worst news leads. It opens a card
 * with each reviewer, what they said and whether it still counts. With nobody asked there is
 * no pill.
 */
export function ReviewPill({
  reviewers,
  fixing = 0,
  fixed = 0,
  resolved = 0,
  onComments,
  onAskSomeone,
  onEditNote,
  onCancel,
  onAskAgain,
  required = false,
  onRequiredChange,
}: ReviewPillProps) {
  const said = describeReview(reviewers, { fixing, fixed });
  if (!said) return null;
  const open = reviewers.reduce((sum, item) => sum + (item.open ?? 0), 0);
  const waiting = reviewers.filter((item) => item.verdict === "asked");
  const nobodyYet = waiting.length === reviewers.length;
  const names = waiting.map((item) => item.name.split(" ")[0]).join(" and ");
  return (
    <StatusPill label="Review" dot={said.dot} words={said.words} more={said.more} card>
      <h2 className={styles.cardHeading}>Review</h2>
      <ul aria-label="Reviewers" className={styles.reviewers}>
        {reviewers.map((reviewer) => {
          const badge = badgeFor(reviewer);
          const name = reviewer.name.split(" ")[0];
          return (
            <li key={reviewer.name} className={styles.reviewer}>
              <Avatar
                name={reviewer.name}
                decorative
                {...(reviewer.presence === undefined ? {} : { presence: reviewer.presence })}
              />
              <span className={styles.words}>
                <span className={styles.label}>{reviewer.name}</span>
                <span className={styles.quiet}>{whatTheyDid(reviewer)}</span>
              </span>
              {badge && (
                <Badge variant={badge.variant}>
                  {badge.icon && <Icon icon={badge.icon} />}
                  {badge.word}
                </Badge>
              )}
              {reviewer.verdict === "asked" && onCancel && (
                <IconButton
                  icon={Close}
                  size="sm"
                  label={`Stop asking ${name}`}
                  onClick={() => onCancel(reviewer.name)}
                />
              )}
              {reviewer.verdict === "asked" && reviewer.note !== undefined && (
                <q className={styles.askedNote}>{reviewer.note}</q>
              )}
              {reviewer.verdict === "out-of-date" && onAskAgain && (
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(styles.again)}
                  onClick={() => onAskAgain(reviewer.name)}
                >
                  <Icon icon={TrustAsk} />
                  Ask {name} to look again
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className={styles.cardRows}>
        {(open > 0 || resolved > 0) && (
          <button type="button" className={styles.cardRow} onClick={onComments}>
            <Icon icon={Comments} />
            {open === 0 ? "No comments" : `${open} ${open === 1 ? "comment" : "comments"}`} open
            {resolved > 0 && `, ${resolved} resolved`}
          </button>
        )}
        <button type="button" className={styles.cardRow} onClick={onAskSomeone}>
          <Icon icon={AddPerson} />
          Ask someone else
        </button>
        {nobodyYet && onEditNote && (
          <button type="button" className={styles.cardRow} onClick={onEditNote}>
            <Icon icon={Rename} />
            Edit the note
          </button>
        )}
        {onRequiredChange && (
          <label className={styles.cardRow}>
            <Icon icon={Trust} />
            <span className={styles.words}>Require approval</span>
            <Switch checked={required} onCheckedChange={onRequiredChange} />
          </label>
        )}
      </div>
      {nobodyYet && (
        <p className={styles.promise}>
          <Icon icon={OnlyYou} />
          You will hear when {names} {waiting.length === 1 ? "submits" : "submit"}. Until then,
          whether they have started is theirs to say.
        </p>
      )}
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
