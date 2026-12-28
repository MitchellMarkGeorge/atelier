import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button, buttonVariants } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Failed,
  Link,
  Problem,
  PullRequest,
  Ready,
  Regenerate,
  TrustRisky,
} from "../Icon/icons.ts";
import { Skeleton } from "../Skeleton/index.ts";
import styles from "./ReviewSummary.module.css";

const SECTIONS = [
  ["intent", "Intent"],
  ["decisions", "Decisions"],
  ["changed", "What changed"],
  ["tested", "Tested"],
  ["open", "Open"],
  ["approvals", "Approvals"],
] as const;

/** One part of the summary each. Every claim links to its evidence. */
export type SummarySections = Partial<Record<(typeof SECTIONS)[number][0], ReactNode>>;

export interface ReviewSummaryProps {
  agent?: { name: string; mark?: ReactNode };
  /** "10:52" */
  writtenAt?: string;
  /** "checkpoints #1 to #6" */
  covers?: string;
  /** what is written so far. While it is being written, a missing one has lines in its place */
  sections: SummarySections;
  generating?: boolean;
  /** things happened after it was written: "2 turns since this was written, in acme/storefront" */
  stale?: string;
  /** writes it again. Left out, the viewer cannot */
  onRegenerate?: () => void;
  /** why it cannot be written again now: "Sam’s MacBook is offline" */
  cannotRegenerate?: string;
  /** the foot: an `OpenPullRequest`, or an `OpenedPullRequest` once there is one */
  children?: ReactNode;
  className?: string;
}

/**
 * Called Summary in the app. The generated account of a session when its owner marks it
 * ready: what was meant, decided, changed, tested, and is still open. It becomes the pull
 * request's description. It says that it was generated and by which agent.
 */
export function ReviewSummary({
  agent = { name: "Claude" },
  writtenAt,
  covers,
  sections,
  generating = false,
  stale,
  onRegenerate,
  cannotRegenerate,
  children,
  className,
}: ReviewSummaryProps) {
  const titleId = useId();
  const reasonId = useId();
  // its completion is said once
  const [announcement, setAnnouncement] = useState("");
  const was = useRef(generating);
  useEffect(() => {
    if (was.current && !generating) setAnnouncement("The summary is ready");
    was.current = generating;
  }, [generating]);

  return (
    <article
      data-slot="review-summary"
      aria-labelledby={titleId}
      aria-busy={generating}
      className={cn(styles.summary, className)}
    >
      <header className={styles.head}>
        <AgentMark
          name={agent.name}
          size="sm"
          {...(agent.mark === undefined ? {} : { mark: agent.mark })}
        />
        <h2 id={titleId} className={styles.title}>
          Summary
        </h2>
        <span className={styles.quiet}>
          {generating
            ? `${agent.name} is writing this`
            : [
                `Written by ${agent.name}`,
                writtenAt,
                covers === undefined ? undefined : `covers ${covers}`,
              ]
                .filter((part) => part !== undefined)
                .join(" · ")}
        </span>
      </header>

      {stale !== undefined && (
        <p role="status" className={styles.stale}>
          <Icon icon={Problem} size={14} />
          {stale}
        </p>
      )}

      <div className={styles.sections}>
        {SECTIONS.map(([key, heading]) => {
          const body = sections[key];
          if (body === undefined && !generating) return null;
          return (
            <section key={key} className={styles.section}>
              <h3 className={styles.heading}>{heading}</h3>
              <div className={styles.prose}>
                {body ?? (
                  <>
                    <Skeleton className={styles.bar} />
                    <Skeleton className={styles.bar} />
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <footer className={styles.foot}>
        {children}
        {(onRegenerate ?? cannotRegenerate) !== undefined && (
          <Button
            variant="ghost"
            disabled={generating || cannotRegenerate !== undefined}
            focusableWhenDisabled
            {...(cannotRegenerate === undefined ? {} : { "aria-describedby": reasonId })}
            onClick={onRegenerate}
          >
            <Icon icon={Regenerate} />
            Write it again
          </Button>
        )}
        {cannotRegenerate !== undefined && (
          <span id={reasonId} className={styles.quiet}>
            {cannotRegenerate}
          </span>
        )}
      </footer>
      <span role="status" className={styles.srOnly}>
        {announcement}
      </span>
    </article>
  );
}

export interface OpenPullRequestProps {
  /** how many it opens: one for each repository that changed */
  count?: number;
  /** the owner's name, for everyone else, who can only ask them */
  owner?: string;
  /** what it will do outside the session: "Pushes feat/empty-cart to origin" */
  detail: string;
  disabled?: boolean;
  onOpen?: () => void;
}

/**
 * The session's one primary action once it is ready. Opening a pull request leaves the
 * session, so it carries the Risky chip and says what it will do.
 */
export function OpenPullRequest({
  count = 1,
  owner,
  detail,
  disabled = false,
  onOpen,
}: OpenPullRequestProps) {
  const what = count === 1 ? "pull request" : `${count} pull requests`;
  return (
    <>
      <Button
        variant={owner === undefined ? "default" : "outline"}
        disabled={disabled}
        onClick={onOpen}
      >
        <Icon icon={PullRequest} />
        {owner === undefined
          ? `Open ${what}`
          : `Ask ${owner} to open ${count === 1 ? "the pull request" : `the ${what}`}`}
      </Button>
      <span className={styles.risk}>
        <Badge variant="risky">
          <Icon icon={TrustRisky} />
          Risky
        </Badge>
        <span className={styles.quiet}>{detail}</span>
      </span>
    </>
  );
}

export interface OpenedPullRequestProps {
  /** "#1284" */
  number: string;
  href: string;
  /** the checks, in words: "checks passing" */
  status: string;
}

/** In its place once the pull request is open: a link to it, and how its checks are. */
export function OpenedPullRequest({ number, href, status }: OpenedPullRequestProps) {
  return (
    <>
      {/* a link that looks like a button: `Button` would be announced as one */}
      <a
        href={href}
        aria-label={`Pull request ${number}, on GitHub`}
        className={buttonVariants({ variant: "outline" })}
      >
        <Icon icon={Link} />
        Pull request {number}
      </a>
      <span className={styles.quiet}>{status}</span>
    </>
  );
}

export interface SummaryLineProps {
  /** `passed` and `failed` have an icon as well as the words. `open` is still unresolved */
  kind: "passed" | "failed" | "open";
  children: ReactNode;
}
const LINE = { passed: Ready, failed: Failed, open: Problem } as const;

/** A line of Tested or Open: an icon, and what happened in words. */
export function SummaryLine({ kind, children }: SummaryLineProps) {
  return (
    <p data-kind={kind} className={styles.line}>
      <Icon icon={LINE[kind]} />
      <span>{children}</span>
    </p>
  );
}

export interface SummaryApprovalProps {
  person: { name: string; presence?: AvatarProps["presence"] };
  /** the checkpoint they approved up to: "#5". Left out, they approved all of it */
  upTo?: string;
  /** what happened after it: "1 turn since" */
  since?: string;
  /** opens the changes since their approval */
  onShowSince?: () => void;
}

/** Who has approved, and up to where. Pressing "1 turn since" shows what changed after it. */
export function SummaryApproval({ person, upTo, since, onShowSince }: SummaryApprovalProps) {
  const first = person.name.split(" ")[0] ?? person.name;
  return (
    <p className={styles.line}>
      <Avatar
        name={person.name}
        size="sm"
        decorative
        {...(person.presence === undefined ? {} : { presence: person.presence })}
      />
      <span>
        {upTo === undefined ? `${first} approved all` : `${first} approved up to ${upTo}`}
      </span>
      {since !== undefined &&
        (onShowSince ? (
          <Button
            variant="link"
            size="sm"
            aria-label={`${since}, show what changed since ${first} approved`}
            onClick={onShowSince}
          >
            {since}
          </Button>
        ) : (
          <Badge variant="warning">{since}</Badge>
        ))}
    </p>
  );
}
