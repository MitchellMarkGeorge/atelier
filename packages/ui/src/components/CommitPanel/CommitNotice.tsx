import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../Alert/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Busy,
  Changes,
  Check,
  Directory,
  File,
  Key,
  Offline,
  OnlyYou,
  Problem,
  PullRequest,
  PullRequestDraft,
  Ready,
  Rename,
  Soon,
  Stop,
  TrustEdit,
  type IconComponent,
} from "../Icon/icons.ts";
import styles from "./CommitPanel.module.css";

export type CommitNoticeKind =
  /** before: nobody could write the message. `why`: "Claude Code’s key is out of credit." */
  | { kind: "write-yourself"; why: string }
  /** before: the repository's own template. `about`: "Ticket is a guess." */
  | { kind: "template"; file: string; about: string }
  | { kind: "nothing-to-open"; into: string }
  | { kind: "no-git" }
  /** while committing */
  | { kind: "hook-changed-files"; hook: string; files: number }
  | { kind: "signing" }
  /** while pushing */
  | { kind: "offline" }
  | { kind: "retrying"; seconds: number; attempt: number; of: number }
  | { kind: "slow"; elapsed: string; size: string }
  | { kind: "stopped"; commit: string }
  /** a rule said no */
  | { kind: "title-pattern"; rule: string; by: string }
  | { kind: "file-too-big"; file: string; size: string; limit: string; prompt: string }
  | { kind: "single-sign-on"; organization: string }
  /** it is pushed, and there is no pull request */
  | { kind: "not-opened" }
  | { kind: "already-open"; number: string; by: string; at: string }
  | { kind: "not-github"; host: string }
  | { kind: "no-remote" }
  /** done */
  | { kind: "draft-opened"; number: string };

export type CommitNoticeAction =
  | "check"
  | "see-files"
  | "stop"
  | "do-not-push"
  | "try-now"
  | "push-now"
  | "edit-message"
  | "leave-out"
  | "open-github"
  | "open-again"
  | "use-it"
  | "copy-branch"
  | "check-again"
  | "mark-ready";

interface Words {
  icon: IconComponent;
  variant?: ComponentProps<typeof Alert>["variant"];
  title: string;
  detail: string;
  action?: [CommitNoticeAction, string];
}

function wordsFor(notice: CommitNoticeKind): Words {
  switch (notice.kind) {
    case "write-yourself":
      return {
        icon: Rename,
        title: "Write this one yourself",
        detail: `${notice.why} Committing does not need it.`,
      };
    case "template":
      return {
        icon: File,
        title: `Uses ${notice.file} from this repository`,
        detail: notice.about,
        action: ["check", "Check it"],
      };
    case "nothing-to-open":
      return {
        icon: Changes,
        title: "There is nothing to open",
        detail: `This session has no changes against ${notice.into}.`,
      };
    case "no-git":
      return {
        icon: Directory,
        title: "The work is in your folder",
        detail: "There is no repository here, so there is nothing to commit or push.",
      };
    case "hook-changed-files":
      return {
        icon: TrustEdit,
        title: `Your ${notice.hook} hook changed ${notice.files} ${notice.files === 1 ? "file" : "files"}`,
        detail: `${notice.files === 1 ? "It is" : "They are"} in the commit, and in Changes under your hook’s name.`,
        action: ["see-files", notice.files === 1 ? "See it" : "See them"],
      };
    case "signing":
      return {
        icon: Key,
        title: "Waiting for your signing key",
        detail: "Your computer is asking for the passphrase in another window.",
        action: ["stop", "Stop"],
      };
    case "offline":
      return {
        icon: Offline,
        title: "Waiting for a connection",
        detail: "The push you approved goes as soon as this computer is back online.",
        action: ["do-not-push", "Do not push"],
      };
    case "retrying":
      return {
        icon: Soon,
        variant: "warning",
        title: `GitHub is not answering. Trying again in ${notice.seconds}s`,
        detail: `Attempt ${notice.attempt} of ${notice.of}. Your commit is safe here.`,
        action: ["try-now", "Try now"],
      };
    case "slow":
      return {
        icon: Busy,
        title: `Still pushing · ${notice.elapsed}`,
        detail: `The branch is bigger than usual: ${notice.size}.`,
        action: ["stop", "Stop"],
      };
    case "stopped":
      return {
        icon: Stop,
        title: "Stopped before it was pushed",
        detail: `The commit ${notice.commit} is here. Nothing is on GitHub.`,
        action: ["push-now", "Push now"],
      };
    case "title-pattern":
      return {
        icon: Problem,
        variant: "warning",
        title: notice.rule,
        detail: `The rule is set on GitHub by ${notice.by}.`,
        action: ["edit-message", "Edit the message"],
      };
    case "file-too-big":
      return {
        icon: File,
        variant: "warning",
        title: `${notice.file} is ${notice.size}`,
        detail: `GitHub takes files up to ${notice.limit}. It was added in prompt ${notice.prompt}.`,
        action: ["leave-out", "Leave it out"],
      };
    case "single-sign-on":
      return {
        icon: OnlyYou,
        variant: "warning",
        title: `${notice.organization} wants single sign-on for this`,
        detail: `Your sign-in is fine, but ${notice.organization} has not approved it yet.`,
        action: ["open-github", "Open GitHub"],
      };
    case "not-opened":
      return {
        icon: PullRequest,
        variant: "warning",
        title: "The branch is on GitHub, the pull request is not",
        detail: "GitHub stopped answering after the push. Only the last step runs again.",
        action: ["open-again", "Open it again"],
      };
    case "already-open":
      return {
        icon: PullRequest,
        title: `${notice.number} is already open for this branch`,
        detail: `${notice.by} opened it at ${notice.at}.`,
        action: ["use-it", `Use ${notice.number} here`],
      };
    case "not-github":
      return {
        icon: Ready,
        title: `Pushed to ${notice.host}`,
        detail:
          "Atelier opens pull requests on GitHub only. Open a merge request there, and this session watches the branch.",
        action: ["copy-branch", "Copy the branch"],
      };
    case "no-remote":
      return {
        icon: Check,
        title: "This repository has no remote",
        detail: "The commit is on its branch, in your own repository.",
        action: ["check-again", "Check again"],
      };
    default:
      return {
        icon: PullRequestDraft,
        title: `Draft pull request ${notice.number}`,
        detail: "Checks run. Nobody is asked to review it yet.",
        action: ["mark-ready", "Mark ready on GitHub"],
      };
  }
}

export interface CommitNoticeProps {
  notice: CommitNoticeKind;
  onAction?: (action: CommitNoticeAction) => void;
}

/**
 * Where a commit, a push or a pull request has got to, or why it stopped. It says what is safe
 * and where it is, then the one thing that can be done.
 */
export function CommitNotice({ notice, onAction }: CommitNoticeProps) {
  const { icon, variant, title, detail, action } = wordsFor(notice);
  return (
    <Alert role="status" {...(variant === undefined ? {} : { variant })}>
      <Icon icon={icon} className={cn(notice.kind === "slow" && styles.turning)} />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{detail}</AlertDescription>
      {action && (
        <AlertAction beside>
          <Button variant="outline" size="sm" onClick={() => onAction?.(action[0])}>
            {action[1]}
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}
