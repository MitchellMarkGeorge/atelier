import { cn } from "../../lib/cn.ts";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import { Copy, PullRequest as PullRequestIcon, Regenerate, ShareLink } from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import { StatusPill } from "../StatusPill/index.ts";
import { describePullRequests, summarizeChecks, type PullRequest } from "./pullRequests.ts";
import styles from "./PullRequestCard.module.css";

/** One pull request's state as a dot and a few words. */
function stateOf(item: PullRequest): { dot: StatusDotState; words: string } {
  if (item.state === "merged") return { dot: "done", words: "Merged" };
  if (item.state === "closed") return { dot: "idle", words: "Closed" };
  if (item.state === "not-opened") return { dot: "waiting", words: "Not opened" };
  const checks = summarizeChecks(item.checks);
  if (item.ready === true) return { dot: "done", words: "Ready to merge" };
  if (checks?.state === "failed") return { dot: "waiting", words: checks.words };
  if (item.state === "changes-requested") return { dot: "waiting", words: "Changes requested" };
  if (checks) return { dot: checks.state === "running" ? "working" : "done", words: checks.words };
  return { dot: "idle", words: item.state === "draft" ? "Draft" : "Open" };
}

const URGENCY: readonly StatusDotState[] = ["failed", "waiting", "working", "done", "idle"];

export interface PullRequestPillProps {
  pullRequests: readonly PullRequest[];
  /** goes to one of them */
  onOpen?: (id: string) => void;
  /** one that was opened somewhere else */
  onAdd?: () => void;
  /** copies the link of each */
  onCopyLinks?: () => void;
  onAskGitHub?: () => void;
  /** when GitHub was last asked: "1m ago" */
  asked?: string;
}

/**
 * The session's pull requests, in the strip: how many, then the state that needs a person most,
 * whichever one it is on. Its menu has a row for each. With none there is no pill.
 */
export function PullRequestPill({
  pullRequests,
  onOpen,
  onAdd,
  onCopyLinks,
  onAskGitHub,
  asked,
}: PullRequestPillProps) {
  if (pullRequests.length === 0) return null;
  const [words = "", more] = describePullRequests(pullRequests).split(" · ");
  const dots = pullRequests.map((item) => stateOf(item).dot);
  const dot = URGENCY.find((state) => dots.includes(state)) ?? "idle";
  return (
    <StatusPill
      label="Pull requests"
      icon={PullRequestIcon}
      dot={dot}
      words={words}
      more={more === undefined ? undefined : more.charAt(0).toUpperCase() + more.slice(1)}
    >
      <DropdownMenuGroup>
        <DropdownMenuLabel>
          {pullRequests.length === 1 ? "Pull request" : `${pullRequests.length} pull requests`}
        </DropdownMenuLabel>
        {pullRequests.map((item) => {
          const state = stateOf(item);
          const about = [
            item.into === undefined ? undefined : `Into ${item.into}`,
            item.files === undefined
              ? undefined
              : `${item.files} ${item.files === 1 ? "file" : "files"}`,
            item.added === undefined
              ? undefined
              : `+${item.added}${item.removed ? ` −${item.removed}` : ""}`,
          ].filter((part) => part !== undefined);
          return (
            <DropdownMenuItem
              key={item.id}
              className={cn(styles.menuRow)}
              onClick={() => onOpen?.(item.id)}
            >
              <Icon icon={PullRequestIcon} />
              <span className={styles.words}>
                <span>
                  {item.repository ?? item.title}{" "}
                  <span className={styles.quiet}>{item.number}</span>
                </span>
                <span className={styles.quiet}>{about.join(" · ")}</span>
              </span>
              <span className={styles.menuState}>
                <StatusDot state={state.dot} />
                {state.words}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      {onAdd && (
        <DropdownMenuItem onClick={onAdd}>
          <Icon icon={ShareLink} />
          Add one that is missing…
        </DropdownMenuItem>
      )}
      {onCopyLinks && (
        <DropdownMenuItem onClick={onCopyLinks}>
          <Icon icon={Copy} />
          Copy {pullRequests.length === 2 ? "both links" : "the links"}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={onAskGitHub}>
        <Icon icon={Regenerate} />
        Ask GitHub now
        {asked !== undefined && <span className={styles.menuState}>{asked}</span>}
      </DropdownMenuItem>
    </StatusPill>
  );
}
