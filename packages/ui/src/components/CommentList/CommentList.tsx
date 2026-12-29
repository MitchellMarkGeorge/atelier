import { useId, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Checkbox } from "../Checkbox/index.ts";
import { EmptyState } from "../EmptyState/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Changes,
  Check,
  File,
  OnlyYou,
  Problem,
  Ready,
  RollBack,
  Soon,
  TrustEdit,
  type IconComponent,
} from "../Icon/icons.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { ToggleGroup, ToggleGroupItem } from "../ToggleGroup/index.ts";
import styles from "./CommentList.module.css";

/** What became of a comment. `prompt` is the turn's number: "#5". */
export type CommentOutcomeKind =
  /** `place`: "Second in the queue" */
  | { kind: "queued"; place: string }
  | { kind: "fixing"; by: string }
  | { kind: "stopped" }
  | { kind: "fixed"; prompt: string; added?: number; removed?: number }
  /** the lines it was on have changed since */
  | { kind: "outdated"; prompt: string }
  | { kind: "file-gone"; file: string }
  | { kind: "rolled-back"; prompt: string }
  /** for everyone but the owner, who alone can send it */
  | { kind: "owner-only"; owner: string };

export type CommentOutcomeAction =
  | "remove"
  | "send-again"
  | "reopen"
  | "resolve"
  | "see-both"
  | "ask-owner";

interface Outcome {
  icon?: IconComponent;
  tone?: "warning" | "success";
  words: ReactNode;
  actions?: readonly [CommentOutcomeAction, string][];
}

function outcomeOf(outcome: CommentOutcomeKind): Outcome {
  switch (outcome.kind) {
    case "queued":
      return { icon: Soon, words: outcome.place, actions: [["remove", "Remove"]] };
    case "fixing":
      return { words: `${outcome.by} sent this · being fixed now` };
    case "stopped":
      return {
        icon: Problem,
        tone: "warning",
        words: "The turn stopped before this was fixed",
        actions: [["send-again", "Send again"]],
      };
    case "fixed":
      return {
        icon: Ready,
        tone: "success",
        words: (
          <>
            Fixed by prompt {outcome.prompt}
            {outcome.added !== undefined && <span className={styles.added}> +{outcome.added}</span>}
            {outcome.removed !== undefined && (
              <span className={styles.removed}> −{outcome.removed}</span>
            )}
          </>
        ),
        actions: [
          ["reopen", "Reopen"],
          ["resolve", "Resolve"],
        ],
      };
    case "outdated":
      return {
        icon: Soon,
        tone: "warning",
        words: `Outdated: prompt ${outcome.prompt} changed these lines`,
        actions: [["see-both", "See both"]],
      };
    case "file-gone":
      return { icon: File, words: `${outcome.file} is gone. The comment stays with the session.` };
    case "rolled-back":
      return {
        icon: RollBack,
        tone: "warning",
        words: `Prompt ${outcome.prompt} was rolled back, so this is open again.`,
      };
    default:
      return {
        icon: OnlyYou,
        words: `Only ${outcome.owner} sends this to Claude`,
        actions: [["ask-owner", `Ask ${outcome.owner}`]],
      };
  }
}

export interface CommentOutcomeProps {
  outcome: CommentOutcomeKind;
  agent?: { name: string; mark?: ReactNode };
  onAction?: (action: CommentOutcomeAction) => void;
}

/** One line under a comment: what became of it, and what can be done about that. */
export function CommentOutcome({
  outcome,
  agent = { name: "Claude" },
  onAction,
}: CommentOutcomeProps) {
  const { icon, tone, words, actions = [] } = outcomeOf(outcome);
  return (
    <div role="status" data-slot="comment-outcome" data-tone={tone} className={styles.outcome}>
      {icon ? (
        <Icon icon={icon} size={14} />
      ) : (
        <>
          <AgentMark
            name={agent.name}
            size="sm"
            {...(agent.mark === undefined ? {} : { mark: agent.mark })}
          />
          <StatusDot state="working" />
        </>
      )}
      <span className={styles.outcomeWords}>{words}</span>
      {actions.map(([action, label]) => (
        <Button
          key={action}
          variant={action === "resolve" ? "outline" : "ghost"}
          size="sm"
          onClick={() => onAction?.(action)}
        >
          {action === "resolve" && <Icon icon={Check} />}
          {label}
        </Button>
      ))}
    </div>
  );
}

export interface ListedComment {
  id: string;
  author: { name: string; presence?: AvatarProps["presence"] };
  /** "10:38" */
  time: string;
  body: ReactNode;
  /** where it is, short: "retry.ts 7–8", "Test run" */
  place: string;
  /** what it is on. A file by default */
  icon?: IconComponent;
  /** it brings its own version of the lines */
  suggestedEdit?: boolean;
  status: "open" | "fixed" | "resolved";
  outcome?: CommentOutcomeKind;
}

type Shown = ListedComment["status"];

export interface CommentListProps {
  comments: readonly ListedComment[];
  /** the ones the owner has ticked, to send together. Left out, nothing can be ticked */
  chosen?: readonly string[];
  onChosenChange?: (ids: string[]) => void;
  /** goes to where it is */
  onOpen?: (id: string) => void;
  onOutcome?: (id: string, action: CommentOutcomeAction) => void;
  defaultShown?: Shown;
}

const FILTERS: readonly [Shown, string][] = [
  ["open", "Open"],
  ["fixed", "Fixed"],
  ["resolved", "Resolved"],
];
const EMPTY: Record<Shown, { title: string; words: string }> = {
  open: { title: "Nothing is open", words: "Comments on the code and on steps show here." },
  fixed: { title: "Nothing fixed yet", words: "Comments show here once Claude has fixed them." },
  resolved: {
    title: "Nothing resolved yet",
    words: "A comment is resolved when someone says it is.",
  },
};

/**
 * The session's comments, by whether they are open. The owner ticks the ones to send, and they
 * go to the agent together, as one prompt, from the message box. Fixed is not resolved: that
 * is for whoever wrote it to say.
 */
export function CommentList({
  comments,
  chosen,
  onChosenChange,
  onOpen,
  onOutcome,
  defaultShown = "open",
}: CommentListProps) {
  const id = useId();
  const [shown, setShown] = useState<Shown>(defaultShown);
  const count = (status: Shown) => comments.filter((item) => item.status === status).length;
  const listed = comments.filter((item) => item.status === shown);
  const canChoose = chosen !== undefined && shown === "open";
  return (
    <div data-slot="comment-list" className={styles.root}>
      <div className={styles.head}>
        <ToggleGroup
          aria-label="Comments to show"
          value={shown}
          onValueChange={(next: Shown) => setShown(next)}
        >
          {FILTERS.map(([value, label]) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
              {count(value) > 0 && <span className={styles.count}>{count(value)}</span>}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {canChoose && chosen.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onChosenChange?.([])}>
            Clear
          </Button>
        )}
      </div>
      {listed.length === 0 ? (
        <EmptyState illustration="comments" title={EMPTY[shown].title}>
          {EMPTY[shown].words}
        </EmptyState>
      ) : (
        <ul className={styles.list}>
          {listed.map((comment) => {
            const ticked = chosen?.includes(comment.id) ?? false;
            // it has been sent, and a second time would be a second turn
            const sent = comment.outcome?.kind === "queued" || comment.outcome?.kind === "fixing";
            const bodyId = `${id}-${comment.id}`;
            const where = (
              <>
                <Icon icon={comment.icon ?? Changes} size={14} />
                {comment.place}
              </>
            );
            return (
              <li
                key={comment.id}
                data-chosen={(canChoose && ticked) || undefined}
                className={styles.item}
              >
                <div className={cn(styles.comment, canChoose && styles.choosable)}>
                  {canChoose && (
                    <Checkbox
                      aria-label={`Send ${comment.author.name}’s comment on ${comment.place}`}
                      aria-describedby={bodyId}
                      checked={ticked}
                      disabled={sent}
                      onCheckedChange={(checked) =>
                        onChosenChange?.(
                          checked
                            ? [...chosen, comment.id]
                            : chosen.filter((item) => item !== comment.id),
                        )
                      }
                    />
                  )}
                  <Avatar
                    name={comment.author.name}
                    size="sm"
                    decorative
                    {...(comment.author.presence === undefined
                      ? {}
                      : { presence: comment.author.presence })}
                  />
                  <span className={styles.who}>
                    <strong>{comment.author.name.split(" ")[0]}</strong> {comment.time}
                  </span>
                  {onOpen ? (
                    <button
                      type="button"
                      className={styles.place}
                      aria-label={`Go to ${comment.place}`}
                      onClick={() => onOpen(comment.id)}
                    >
                      {where}
                    </button>
                  ) : (
                    <span className={styles.place}>{where}</span>
                  )}
                  <div id={bodyId} className={styles.body}>
                    {comment.body}
                    {comment.suggestedEdit === true && (
                      <Badge variant="secondary">
                        <Icon icon={TrustEdit} />
                        Suggested edit
                      </Badge>
                    )}
                  </div>
                </div>
                {comment.outcome && (
                  <CommentOutcome
                    outcome={comment.outcome}
                    onAction={(action) => onOutcome?.(comment.id, action)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
