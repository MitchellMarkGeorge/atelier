import { Notice, type NoticeWords } from "../Alert/index.ts";
import { Branch, Close, Key, Offline, Problem, Rename, Send, TrustRisky } from "../Icon/icons.ts";

/** `other` is the pull request that is not affected: "#482". */
export type SeveralNoticeKind =
  /** writing them */
  | { kind: "write-one"; repository: string; why: string }
  | { kind: "no-changes"; repository: string }
  /** stopped before anything opened */
  | { kind: "hook-refused"; hook: string; repository: string }
  /** only one of them opens */
  | { kind: "another-host"; repository: string; host: string }
  | { kind: "not-visible"; repository: string }
  | { kind: "key-found"; repository: string; file: string; line: number }
  /** they are open, and one differs */
  | { kind: "closed"; number: string; other: string }
  | { kind: "does-not-fit"; number: string; into: string; other: string }
  | { kind: "no-answer"; repository: string; since: string; other: string }
  | { kind: "not-pushed"; repository: string; files: number; number: string; prompt: string };

export type SeveralNoticeAction =
  | "fix"
  | "try-again"
  | "open-browser"
  | "see-key"
  | "open-github"
  | "settle"
  | "push";

function wordsFor(notice: SeveralNoticeKind): NoticeWords<SeveralNoticeAction> {
  switch (notice.kind) {
    case "write-one":
      return {
        icon: Rename,
        title: `Write the one for ${notice.repository} yourself`,
        detail: `${notice.why} Committing does not need it.`,
      };
    case "no-changes":
      return {
        icon: Branch,
        title: `${notice.repository} has no changes`,
        detail: "It gets no commit and no pull request, and its unused branch is removed.",
      };
    case "hook-refused":
      return {
        icon: Problem,
        variant: "destructive",
        title: `Your ${notice.hook} hook stopped the commit in ${notice.repository}`,
        detail: "Nothing was pushed or opened in any of them.",
        actions: [
          ["fix", "Fix it with Claude"],
          ["try-again", "Try again"],
        ],
      };
    case "another-host":
      return {
        icon: Branch,
        title: `${notice.repository} is on ${notice.host}`,
        detail: "Its branch is pushed, and it stops there. The other pull request opens as usual.",
      };
    case "not-visible":
      return {
        icon: Key,
        variant: "warning",
        title: `GitHub does not let this account see ${notice.repository}`,
        detail: "Sign in with one that can, or open its page in the browser.",
        actions: [["open-browser", "Open in browser"]],
      };
    case "key-found":
      return {
        icon: TrustRisky,
        variant: "destructive",
        title: `GitHub found a key in ${notice.repository}`,
        detail: `${notice.file}, line ${notice.line}. Its pull request waits for a new commit. The other one opened.`,
        actions: [["see-key", "See it"]],
      };
    case "closed":
      return {
        icon: Close,
        title: `${notice.number} was closed on GitHub`,
        detail: `${notice.other} is merged. Open ${notice.number} again there, or archive the session as it is.`,
        actions: [["open-github", "View on GitHub"]],
      };
    case "does-not-fit":
      return {
        icon: Problem,
        variant: "warning",
        title: `${notice.number} no longer fits ${notice.into}`,
        detail: `${notice.other} is not affected.`,
        actions: [["settle", "Settle it with Claude"]],
      };
    case "no-answer":
      return {
        icon: Offline,
        title: `No answer about ${notice.repository} since ${notice.since}`,
        detail: `It may be private to another account. ${notice.other} is up to date.`,
        actions: [["try-again", "Try again"]],
      };
    default:
      return {
        icon: Send,
        variant: "warning",
        title: `${notice.files} ${notice.files === 1 ? "file" : "files"} not pushed in ${notice.repository}`,
        detail: `Prompt ${notice.prompt} changed only that one, so only its branch is pushed.`,
        actions: [["push", `Push to ${notice.number}`]],
      };
  }
}

export interface SeveralNoticeProps {
  notice: SeveralNoticeKind;
  onAction?: (action: SeveralNoticeAction) => void;
}

/** With a pull request in each repository: which one differs, and that the others do not. */
export function SeveralNotice({ notice, onAction }: SeveralNoticeProps) {
  return <Notice words={wordsFor(notice)} onAction={onAction} />;
}
