import { useId, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge, type BadgeVariant } from "../Badge/index.ts";
import { Button, IconButton, buttonVariants } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  AskAgent,
  Busy,
  Failed,
  Link,
  Merged,
  More,
  Problem,
  PullRequest as PullRequestIcon,
  PullRequestClosed,
  PullRequestDraft,
  Ready,
  Regenerate,
  Submenu,
  type IconComponent,
} from "../Icon/icons.ts";
import { StatusDot } from "../StatusDot/index.ts";
import {
  summarizeChecks,
  type CheckState,
  type PullRequest,
  type PullRequestCheck,
  type PullRequestState,
} from "./pullRequests.ts";
import styles from "./PullRequestCard.module.css";

const STATE: Record<
  PullRequestState,
  { word: string; variant: BadgeVariant; icon: IconComponent }
> = {
  draft: { word: "Draft", variant: "outline", icon: PullRequestDraft },
  open: { word: "Open", variant: "success", icon: PullRequestIcon },
  "changes-requested": { word: "Changes requested", variant: "warning", icon: PullRequestIcon },
  merged: { word: "Merged", variant: "success", icon: Merged },
  closed: { word: "Closed", variant: "secondary", icon: PullRequestClosed },
  "not-opened": { word: "Not opened", variant: "warning", icon: Problem },
};
const CHECK: Record<CheckState, { word: string; icon: IconComponent }> = {
  running: { word: "running", icon: Busy },
  passed: { word: "passed", icon: Ready },
  failed: { word: "failed", icon: Failed },
};

function StateBadge({ state }: { state: PullRequestState }) {
  const { word, variant, icon } = STATE[state];
  return (
    <Badge variant={variant}>
      <Icon icon={icon} />
      {word}
    </Badge>
  );
}

/** A link that leaves the app, with a button's look, and a name that says where it goes. */
function OnGitHub({ pullRequest }: { pullRequest: PullRequest }) {
  return pullRequest.href === undefined ? null : (
    <a
      href={pullRequest.href}
      aria-label={`View on GitHub, ${pullRequest.number ?? pullRequest.title}`}
      className={buttonVariants({ variant: "outline", size: "sm" })}
    >
      <Icon icon={Link} />
      View on GitHub
    </a>
  );
}

function Check({ check }: { check: PullRequestCheck }) {
  const { word, icon } = CHECK[check.state];
  return (
    <li data-state={check.state} className={styles.line}>
      <Icon icon={icon} />
      <span>
        {check.name} {word}
      </span>
      {check.detail !== undefined && <span className={styles.quiet}>{check.detail}</span>}
    </li>
  );
}

export interface PullRequestReviewer {
  name: string;
  presence?: AvatarProps["presence"];
  /** "Review requested", "Approved", "Asked for changes" */
  words: string;
}

export interface PullRequestMerge {
  by: { name: string; presence?: AvatarProps["presence"] };
  /** "11:20" */
  at: string;
  /** "b81f6c3" */
  commit: string;
  /** how many commits it was made from */
  from: number;
}

export interface PullRequestCardProps {
  pullRequest: PullRequest;
  /** who merged it, when and as what, once it is */
  merge?: PullRequestMerge;
  /** with several repositories, the card is titled with its own */
  repository?: string;
  reviewers?: readonly PullRequestReviewer[];
  /** a failed check: asks the agent to fix it. Left out for someone who cannot */
  onFixChecks?: () => void;
  /** it was not opened: why, in a sentence */
  problem?: string;
  onTryAgain?: () => void;
  /** what git said, for `problem` */
  onShowOutput?: () => void;
  /** GitHub cannot be asked: when this was last true. "Last heard from GitHub at 10:52" */
  lastKnown?: string;
  className?: string;
}

/**
 * A pull request that came out of a session, and whether it is moving: its state, branches,
 * checks and reviewers in words, a link to it, and "Fix it with Claude" when one
 * fails. With several repositories there is one card for each, titled with its repository.
 */
export function PullRequestCard({
  pullRequest,
  merge,
  repository,
  reviewers = [],
  onFixChecks,
  problem,
  onTryAgain,
  onShowOutput,
  lastKnown,
  className,
}: PullRequestCardProps) {
  const titleId = useId();
  const failed = summarizeChecks(pullRequest.checks)?.state === "failed";
  return (
    <Card
      role="group"
      aria-labelledby={titleId}
      data-slot="pull-request-card"
      className={cn(styles.card, className)}
    >
      <div className={styles.head}>
        <Icon icon={pullRequest.state === "merged" ? Merged : PullRequestIcon} />
        <span id={titleId} className={styles.title}>
          {repository ?? pullRequest.title}
        </span>
        {pullRequest.number !== undefined && (
          <span className={styles.number}>{pullRequest.number}</span>
        )}
      </div>
      <div className={styles.body}>
        {repository !== undefined && <span className={styles.text}>{pullRequest.title}</span>}
        <div className={styles.line}>
          <StateBadge state={pullRequest.state} />
          {pullRequest.from !== undefined && (
            <span className={styles.branches}>
              {pullRequest.from} <span aria-hidden>→</span>
              <span className={styles.srOnly}> into </span> {pullRequest.into}
            </span>
          )}
        </div>
        {merge && (
          <dl className={styles.facts}>
            <dt>Merged by</dt>
            <dd className={styles.line}>
              {merge.by.presence !== undefined && (
                <Avatar name={merge.by.name} presence={merge.by.presence} size="sm" decorative />
              )}
              {merge.by.name.split(" ")[0]}, on GitHub at {merge.at}
            </dd>
            <dt>As</dt>
            <dd className={styles.line}>
              <code className={styles.number}>{merge.commit}</code>
              {merge.from === 1
                ? `One commit on ${pullRequest.into ?? "its branch"}`
                : `One commit on ${pullRequest.into ?? "its branch"}, made from ${merge.from}`}
            </dd>
          </dl>
        )}
        {lastKnown !== undefined && (
          <p role="status" className={cn(styles.line, styles.quiet)}>
            <Icon icon={Problem} />
            {lastKnown}
          </p>
        )}
        {problem !== undefined && <p className={styles.text}>{problem}</p>}
        {((pullRequest.checks?.length ?? 0) > 0 || reviewers.length > 0) && (
          <ul className={styles.lines}>
            {pullRequest.checks?.map((check) => (
              <Check key={check.name} check={check} />
            ))}
            {reviewers.map((reviewer) => (
              <li key={reviewer.name} className={styles.line}>
                <Avatar
                  name={reviewer.name}
                  size="sm"
                  decorative
                  {...(reviewer.presence === undefined ? {} : { presence: reviewer.presence })}
                />
                <span>
                  {reviewer.name}
                  <span className={styles.quiet}> {reviewer.words}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={styles.foot}>
        {onTryAgain && (
          <Button size="sm" onClick={onTryAgain}>
            Try again
          </Button>
        )}
        {onShowOutput && (
          <Button variant="outline" size="sm" onClick={onShowOutput}>
            See what git said
          </Button>
        )}
        <OnGitHub pullRequest={pullRequest} />
        {failed && onFixChecks && (
          <Button variant="outline" size="sm" onClick={onFixChecks}>
            Fix it with Claude
          </Button>
        )}
      </div>
    </Card>
  );
}

export interface PullRequestsNextProps {
  pullRequests: readonly PullRequest[];
}

/** Under the cards, with one in each repository: what waits for the others, and what prompting does now. */
export function PullRequestsNext({ pullRequests }: PullRequestsNextProps) {
  const opened = pullRequests.filter((item) => item.state !== "not-opened");
  const merged = pullRequests.filter((item) => item.state === "merged");
  if (merged.length === pullRequests.length) return null;
  const missing = opened.length < pullRequests.length;
  return (
    <div className={styles.next}>
      {missing && opened[0]?.number !== undefined && (
        <p className={styles.nextLine}>
          <Icon icon={Regenerate} />
          {opened[0].number} says that another pull request is on its way.
        </p>
      )}
      {!missing && merged.length > 0 && (
        <p className={styles.nextLine}>
          <Icon icon={Regenerate} />
          Nothing is cleared away until {pullRequests.length === 2 ? "both are" : "all are"} merged.
        </p>
      )}
      <p className={styles.nextLine}>
        <Icon icon={AskAgent} />
        Keep prompting here. What you change goes to the same branch when you push it.
      </p>
    </div>
  );
}

export interface PullRequestListProps {
  /** built on each other, in the order they merge */
  stacked?: readonly PullRequest[];
  /** each goes into the base branch on its own */
  separate?: readonly PullRequest[];
  /** "Opened by Claude", or "1 opened in a terminal" */
  openedBy?: string;
  onFixChecks?: (id: string) => void;
  onShowLog?: (id: string) => void;
  /** a row's menu, as `DropdownMenuItem`s: See its changes, Copy the link, Not part of this session */
  menu?: (pullRequest: PullRequest) => ReactNode;
}

function Row({
  pullRequest,
  onFixChecks,
  onShowLog,
  menu,
}: {
  pullRequest: PullRequest;
} & Pick<PullRequestListProps, "onFixChecks" | "onShowLog" | "menu">) {
  const checks = summarizeChecks(pullRequest.checks);
  // one with a failed check opens by itself, until the reader chooses otherwise
  const [chosen, setChosen] = useState<boolean>();
  const open = chosen ?? checks?.state === "failed";
  const bodyId = useId();
  const about = [
    pullRequest.into === undefined ? undefined : `Into ${pullRequest.into}`,
    pullRequest.files === undefined
      ? undefined
      : `${pullRequest.files} ${pullRequest.files === 1 ? "file" : "files"}`,
  ].filter((part) => part !== undefined);
  const settled = pullRequest.state === "merged" || pullRequest.state === "closed";
  return (
    <li className={styles.item}>
      <div className={styles.row}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          className={styles.open}
          onClick={() => setChosen(!open)}
        >
          <Icon icon={STATE[pullRequest.state].icon} />
          <span className={styles.words}>
            <span className={styles.name}>
              {pullRequest.title} <span className={styles.quiet}>{pullRequest.number}</span>
            </span>
            <span className={styles.quiet}>
              {about.join(" · ")}
              {pullRequest.added !== undefined && (
                <span className={styles.added}> +{pullRequest.added}</span>
              )}
              {pullRequest.removed !== undefined && (
                <span className={styles.removed}> −{pullRequest.removed}</span>
              )}
            </span>
          </span>
          <span className={styles.state}>
            {settled || !checks ? (
              STATE[pullRequest.state].word
            ) : (
              <>
                <StatusDot
                  state={
                    checks.state === "failed"
                      ? "waiting"
                      : checks.state === "running"
                        ? "working"
                        : "done"
                  }
                />
                {checks.words}
              </>
            )}
          </span>
          <span className={styles.chevron}>
            <Icon icon={Submenu} size={14} />
          </span>
        </button>
        {menu && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <IconButton
                  icon={More}
                  label={`More, ${pullRequest.number ?? pullRequest.title}`}
                  size="sm"
                />
              }
            />
            <DropdownMenuContent align="end">{menu(pullRequest)}</DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {open && (
        <div id={bodyId} className={styles.details}>
          <ul className={styles.lines}>
            {pullRequest.checks?.map((check) => (
              <Check key={check.name} check={check} />
            ))}
          </ul>
          <div className={styles.actions}>
            {checks?.state === "failed" && onFixChecks && (
              <Button size="sm" onClick={() => onFixChecks(pullRequest.id)}>
                Fix it with Claude
              </Button>
            )}
            {checks?.state === "failed" && onShowLog && (
              <Button variant="outline" size="sm" onClick={() => onShowLog(pullRequest.id)}>
                See the log
              </Button>
            )}
            <OnGitHub pullRequest={pullRequest} />
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * Three or more pull requests in one repository, as one card: a row each, which opens in
 * place. Those built on each other come first, in the order they merge; one that goes into the
 * base branch on its own comes after. With only one kind there are no headings.
 */
export function PullRequestList({
  stacked = [],
  separate = [],
  openedBy,
  ...row
}: PullRequestListProps) {
  const id = useId();
  const both = stacked.length > 0 && separate.length > 0;
  const count = stacked.length + separate.length;
  const group = (heading: string, items: readonly PullRequest[], key: string) =>
    items.length === 0 ? null : (
      <>
        {both && (
          <h2 id={`${id}-${key}`} className={styles.group}>
            {heading}
          </h2>
        )}
        <ul
          className={styles.list}
          {...(both ? { "aria-labelledby": `${id}-${key}` } : { "aria-label": "Pull requests" })}
        >
          {items.map((item) => (
            <Row key={item.id} pullRequest={item} {...row} />
          ))}
        </ul>
      </>
    );
  return (
    <Card
      role="group"
      aria-labelledby={id}
      data-slot="pull-request-list"
      className={cn(styles.card)}
    >
      <div className={styles.head}>
        <span id={id} className={styles.title}>
          {count} pull requests
        </span>
        {openedBy !== undefined && <span className={styles.quiet}>{openedBy}</span>}
      </div>
      {group("Built on each other, merge in this order", stacked, "stacked")}
      {group(separate.length === 1 ? "Separate change" : "Separate changes", separate, "separate")}
    </Card>
  );
}
