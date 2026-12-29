import { useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Fold } from "../Collapsible/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  AskAgent,
  Check,
  Close,
  CodeFile,
  Comments,
  Ready,
  Rename,
  TrustEdit,
  type IconComponent,
} from "../Icon/icons.ts";
import { SuggestEditor, type CodeLines } from "../SuggestedEdit/index.ts";
import { Textarea } from "../Textarea/index.ts";
import styles from "./CommentThread.module.css";

export interface CommentAnchor {
  /** what it is on, in words, for the thread's name: "EmptyCart.tsx line 8" */
  label: string;
  /** how the anchor is written: "src/cart/EmptyCart.tsx · line 8". Left out, the label */
  place?: string;
  /** a file by default; a step or a preview has its own */
  icon?: IconComponent;
  /** with several repositories, which one */
  repository?: string;
  /** goes there. Left out, the anchor is not pressed, as under the line itself */
  onGo?: () => void;
}

export interface Comment {
  id: string;
  author: { name: string; presence?: AvatarProps["presence"] };
  /** "10:18" */
  time: string;
  body: ReactNode;
}

export interface CommentThreadProps extends Omit<ComponentProps<"section">, "children"> {
  anchor: CommentAnchor;
  comments: readonly Comment[];
  /** what happened after it was sent: a `CommentSent` for each run */
  sent?: ReactNode;
  /** the foot: Send to Claude or Ask Sam, Reply, Resolve; or the box to reply in */
  children?: ReactNode;
  /** who resolved it. The thread folds to one line, which opens it again */
  resolvedBy?: string;
  /** the line or step it was on is gone */
  outdated?: boolean;
}

/**
 * A conversation between people, anchored to a line, a step or an element. In a shared
 * session comments are for people: writing one starts no agent turn. Only the owner sends a
 * thread to the agent, and for them that is the primary action. Resolved, it folds to a line,
 * so the code under it closes up and the reader keeps their place.
 */
export function CommentThread({
  anchor,
  comments,
  sent,
  children,
  resolvedBy,
  outdated = false,
  className,
  ...props
}: CommentThreadProps) {
  const [shown, setShown] = useState(false);
  const bodyId = useId();
  const folded = resolvedBy !== undefined && !shown;
  const where = (
    <>
      <Icon icon={anchor.icon ?? CodeFile} size={14} />
      <span className={styles.place}>{anchor.place ?? anchor.label}</span>
      {anchor.repository !== undefined && (
        <span className={styles.repository}>{anchor.repository}</span>
      )}
    </>
  );
  return (
    <section
      data-slot="comment-thread"
      aria-label={`Comment thread on ${anchor.label}`}
      className={cn(styles.thread, className)}
      {...props}
    >
      {resolvedBy !== undefined && (
        <button
          type="button"
          aria-expanded={shown}
          aria-controls={shown ? bodyId : undefined}
          className={styles.resolved}
          onClick={() => setShown(!shown)}
        >
          <Icon icon={Ready} size={14} />
          Resolved by {resolvedBy}
          <span className={styles.quiet}>
            {comments.length} {comments.length === 1 ? "comment" : "comments"}
          </span>
        </button>
      )}
      <Fold open={!folded} id={bodyId}>
        <div className={styles.body}>
          <div className={styles.anchor}>
            {anchor.onGo ? (
              <button type="button" className={styles.go} onClick={anchor.onGo}>
                {where}
              </button>
            ) : (
              <span className={styles.go}>{where}</span>
            )}
            {outdated && <Badge variant="outline">Outdated</Badge>}
          </div>
          <ul className={styles.comments}>
            {comments.map((comment) => (
              <li key={comment.id} className={styles.comment}>
                <Avatar
                  name={comment.author.name}
                  size="sm"
                  decorative
                  {...(comment.author.presence === undefined
                    ? {}
                    : { presence: comment.author.presence })}
                />
                <span className={styles.who}>
                  <span className={styles.name}>{comment.author.name}</span>
                  <span className={styles.quiet}>{comment.time}</span>
                </span>
                <div className={styles.text}>{comment.body}</div>
              </li>
            ))}
          </ul>
          {sent}
          {children !== undefined && <div className={styles.foot}>{children}</div>}
        </div>
      </Fold>
    </section>
  );
}

export interface CommentActionsProps {
  /** the owner's name, for everyone else, who can only ask them. Left out, the viewer is the owner */
  owner?: string;
  onSend?: () => void;
  onAskOwner?: () => void;
  /** the owner has been asked, and has not answered yet */
  asked?: boolean;
  /** the agent has answered: Resolve becomes the primary action, and sending is Send again */
  replied?: boolean;
  onReply?: () => void;
  onResolve?: () => void;
}

/** A thread's actions: Send to Claude for the owner and Ask Sam for everyone else, Reply, Resolve. */
export function CommentActions({
  owner,
  onSend,
  onAskOwner,
  asked = false,
  replied = false,
  onReply,
  onResolve,
}: CommentActionsProps) {
  const send = replied ? "Send again" : "Send to Claude";
  const resolve = (
    <Button variant={replied ? "default" : "ghost"} size="sm" onClick={onResolve}>
      <Icon icon={Check} />
      Resolve
    </Button>
  );
  return (
    <>
      {replied && resolve}
      {owner === undefined ? (
        <Button
          size="sm"
          variant={replied ? "outline" : "default"}
          aria-label={`${send}, this comment`}
          onClick={onSend}
        >
          <Icon icon={AskAgent} />
          {send}
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled={asked} onClick={onAskOwner}>
          {asked ? `Waiting for ${owner}` : `Ask ${owner}`}
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={onReply}>
        Reply
      </Button>
      {!replied && resolve}
    </>
  );
}

export interface SendToAgentProps {
  /** what will be sent: the thread's words with who wrote them, and where it is */
  prompt: string;
  onSend?: (prompt: string) => void;
  onCancel?: () => void;
}

/** Before a thread goes to the agent: the prompt as it will be sent, which can be changed first. */
export function SendToAgent({ prompt, onSend, onCancel }: SendToAgentProps) {
  const [text, setText] = useState(prompt);
  return (
    <form
      aria-label="Send to Claude"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() !== "") onSend?.(text.trim());
      }}
    >
      <Textarea
        aria-label="The prompt that will be sent"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={styles.line}>
        <span className={styles.quiet}>A checkpoint is saved before it runs.</span>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={text.trim() === ""}>
          Send
        </Button>
      </div>
    </form>
  );
}

export interface CommentSentProps {
  /** the agent's mark, and whether it is at work */
  agent?: { name: string; mark?: ReactNode };
  /** `queued` waits its turn, `working` is under way, `replied` has an answer to look at */
  state: "queued" | "working" | "replied";
  /** "Sam sent this to Claude · working on it", with links to the turn and the changed lines */
  children: ReactNode;
}

/** What happened to a thread after it was sent, on the agent's own surface. A thread sent twice has two. */
export function CommentSent({ agent = { name: "Claude" }, state, children }: CommentSentProps) {
  return (
    <div role="status" data-slot="comment-sent" data-state={state} className={styles.sent}>
      <AgentMark
        name={agent.name}
        size="sm"
        className={styles.agent}
        {...(agent.mark === undefined ? {} : { mark: agent.mark })}
      />
      <span className={styles.sentText}>{children}</span>
    </div>
  );
}

export interface CommentDraft {
  text: string;
  /** the lines as the writer would have them, when they suggested an edit */
  suggestion?: string;
}

export interface CommentBoxProps {
  /**
   * `alone`: it goes to the agent. `reviewing`: only you see it until you submit, unless it
   * starts with @Claude, which reads and answers and changes nothing
   */
  mode: "alone" | "reviewing";
  /** the lines it is on. With them there is a button to suggest an edit */
  lines?: CodeLines;
  /** alone: keeps it and starts another, so several go as one prompt */
  onAddAnother?: (draft: CommentDraft) => void;
  /** alone: sends it to the agent */
  onSend?: (draft: CommentDraft) => void;
  /** reviewing: everyone sees it now */
  onPost?: (draft: CommentDraft) => void;
  /** reviewing: it waits until the review is submitted */
  onAddToReview?: (draft: CommentDraft) => void;
  /** reviewing, with @Claude typed first */
  onAskClaude?: (draft: CommentDraft) => void;
  onCancel?: () => void;
  defaultValue?: string;
}

/**
 * One box for comments, questions and suggested edits, with no choice to make before typing.
 * Only its bottom line changes, because it says where this goes and who sees it. Mod+Enter
 * does the last button, and Esc leaves.
 */
export function CommentBox({
  mode,
  lines,
  onAddAnother,
  onSend,
  onPost,
  onAddToReview,
  onAskClaude,
  onCancel,
  defaultValue = "",
}: CommentBoxProps) {
  const [text, setText] = useState(defaultValue);
  const [suggestion, setSuggestion] = useState<string>();
  const field = useRef<HTMLTextAreaElement>(null);
  const asksClaude = mode === "reviewing" && /^\s*@claude\b/i.test(text);
  const empty = text.trim() === "" && (suggestion === undefined || suggestion === lines?.text);

  const give = (to: ((draft: CommentDraft) => void) | undefined) => () => {
    if (empty) return;
    to?.({ text: text.trim(), ...(suggestion === undefined ? {} : { suggestion }) });
    setText("");
    setSuggestion(undefined);
  };
  const [line, second, main] =
    mode === "alone"
      ? ([
          "Goes to Claude",
          { label: "Add another first", run: give(onAddAnother) },
          { label: "Send", run: give(onSend) },
        ] as const)
      : asksClaude
        ? ([
            "It can answer, not change anything. Everyone here sees both.",
            undefined,
            { label: "Ask Claude", run: give(onAskClaude) },
          ] as const)
        : ([
            "Only you, until you submit",
            { label: "Post it now", run: give(onPost) },
            { label: "Add to review", run: give(onAddToReview) },
          ] as const);

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- keys from the fields inside it
    <form
      data-slot="comment-box"
      aria-label="Write a comment"
      className={styles.box}
      onSubmit={(event) => {
        event.preventDefault();
        main.run();
      }}
      // before the code editor inside it, where the same keys add a line
      onKeyDownCapture={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          event.stopPropagation();
          main.run();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && onCancel) {
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <Textarea
        ref={field}
        aria-label="Comment"
        placeholder={mode === "alone" ? "Ask, or say what to change" : "Comment, or @Claude to ask"}
        value={text}
        className={cn(styles.field)}
        onChange={(event) => setText(event.target.value)}
      />
      {lines !== undefined && suggestion !== undefined && (
        <div className={styles.suggestion}>
          <SuggestEditor
            lines={lines}
            onChange={setSuggestion}
            onRemove={() => {
              setSuggestion(undefined);
              field.current?.focus();
            }}
            onLeave={() => field.current?.focus()}
          />
        </div>
      )}
      <div className={styles.line}>
        {lines !== undefined && suggestion === undefined && (
          <Button
            variant="ghost"
            size="sm"
            className={cn(styles.suggest)}
            aria-label="Suggest an edit"
            onClick={() => setSuggestion(lines.text)}
          >
            <Icon icon={TrustEdit} />
            <span className={styles.suggestWord}>Suggest an edit</span>
          </Button>
        )}
        <span aria-live="polite" className={styles.quiet}>
          {line}
        </span>
        {second && (
          <Button variant="ghost" size="sm" disabled={empty} onClick={second.run}>
            {second.label}
          </Button>
        )}
        <Button type="submit" size="sm" disabled={empty}>
          {main.label}
        </Button>
      </div>
    </form>
  );
}

export interface OwnCommentProps {
  children: ReactNode;
  /** `waiting` to be sent with the others, or `fixed` beside its new lines */
  state: "waiting" | "fixed";
  onEdit?: () => void;
  onRemove?: () => void;
  onReply?: () => void;
}

/** Your own comment while you work alone: no name or picture, and Fixed when it is done. */
export function OwnComment({ children, state, onEdit, onRemove, onReply }: OwnCommentProps) {
  return (
    <div data-slot="own-comment" className={styles.own}>
      <Icon icon={Comments} size={14} />
      <div className={styles.ownText}>{children}</div>
      {state === "waiting" ? (
        <>
          <IconButton icon={Rename} label="Edit this comment" size="sm" onClick={onEdit} />
          <IconButton icon={Close} label="Remove this comment" size="sm" onClick={onRemove} />
        </>
      ) : (
        <>
          <Badge variant="success">
            <Icon icon={Check} />
            Fixed
          </Badge>
          <Button variant="ghost" size="sm" onClick={onReply}>
            Reply
          </Button>
        </>
      )}
    </div>
  );
}
