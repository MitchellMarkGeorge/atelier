import { Notice, type NoticeWords } from "../Alert/index.ts";
import {
  Close,
  Plan,
  Problem,
  Ready,
  RollBack,
  Soon,
  Thinking,
  Unsure,
  Waiting,
} from "../Icon/icons.ts";

/** `reviewer` is who will be asked: "Jonas". */
export type FirstPassNoticeKind =
  /** while it checks */
  | { kind: "paused" }
  | { kind: "asleep"; read: number; of: number; reviewer: string }
  /** `plan`: "Claude Max". `resets`: "14:00" */
  | { kind: "limit"; plan: string; resets: string; reviewer: string }
  | { kind: "unfinished" }
  /** after it checked */
  | { kind: "nothing-found"; files: number; reviewer: string }
  | { kind: "taken-back"; fixes: number; test: string }
  | { kind: "undone"; finding: string }
  | { kind: "not-settled"; rounds: number }
  | { kind: "changed-since"; files: number; reviewer: string }
  /** for whoever reads it */
  | { kind: "all-listed"; findings: number; reviewer: string }
  | { kind: "not-checked"; owner: string }
  /** working alone, before a pull request */
  | { kind: "offer" };

export type FirstPassNoticeAction =
  | "ask-now"
  | "try-again"
  | "show"
  | "bring-back"
  | "check-again"
  | "check";

function wordsFor(notice: FirstPassNoticeKind): NoticeWords<FirstPassNoticeAction> {
  switch (notice.kind) {
    case "paused":
      return {
        dot: "idle",
        title: "Paused while Claude works on your prompt",
        detail: "It reads the new version after that",
      };
    case "asleep":
      return {
        icon: Soon,
        title: `Stopped at ${notice.read} of ${notice.of} files`,
        detail: `Goes on when this computer is awake. ${notice.reviewer} has not been asked yet.`,
        actions: [["ask-now", `Ask ${notice.reviewer} now`]],
      };
    case "limit":
      return {
        icon: Soon,
        title: `The check stopped at your ${notice.plan} limit`,
        detail: `It resets at ${notice.resets}. You can ask ${notice.reviewer} without it.`,
        actions: [["ask-now", `Ask ${notice.reviewer} now`]],
      };
    case "unfinished":
      return {
        icon: Problem,
        title: "The check could not finish",
        detail: "The summary says so, and what it did find is kept.",
        actions: [["try-again", "Try again"]],
      };
    case "nothing-found":
      return {
        icon: Ready,
        good: true,
        title: `Read ${notice.files === 1 ? "the file" : `all ${notice.files} files`} and found nothing`,
        detail: `That is not a promise. ${notice.reviewer} is asked now.`,
      };
    case "taken-back":
      return {
        icon: RollBack,
        title: `${notice.fixes} ${notice.fixes === 1 ? "fix was" : "fixes were"} taken back`,
        detail: `${notice.fixes === 1 ? "It" : "They"} made “${notice.test}” fail. The finding is left for you.`,
        actions: [["show", notice.fixes === 1 ? "Show it" : "Show them"]],
      };
    case "undone":
      return {
        icon: Close,
        title: `“${notice.finding}” undone`,
        detail: "It will not raise this again in this session",
        actions: [["bring-back", "Bring back"]],
      };
    case "not-settled":
      return {
        icon: Waiting,
        title: `Stopped after ${notice.rounds} rounds`,
        detail: "Its fix and its next finding disagree. This one needs a person.",
        actions: [["show", "Show both"]],
      };
    case "changed-since":
      return {
        dot: "waiting",
        title: `${notice.files} ${notice.files === 1 ? "file" : "files"} changed since it checked`,
        detail: `${notice.reviewer} sees this too.`,
        actions: [["check-again", "Check again"]],
      };
    case "all-listed":
      return {
        icon: Plan,
        title: `${notice.findings} ${notice.findings === 1 ? "finding" : "findings"}, and what became of ${notice.findings === 1 ? "it" : "each"}`,
        detail: `Undone and left ones are listed too. Nothing is hidden from ${notice.reviewer}.`,
      };
    case "not-checked":
      return {
        icon: Unsure,
        title: "Not checked first",
        detail: `${notice.owner} chose to ask straight away`,
      };
    default:
      return {
        icon: Thinking,
        title: "Check this before you open the pull request?",
        detail: "The same first pass, with nobody to ask. The summary becomes the description.",
        actions: [["check", "Check it"]],
      };
  }
}

export interface FirstPassNoticeProps {
  notice: FirstPassNoticeKind;
  onAction?: (action: FirstPassNoticeAction) => void;
}

/** What the first pass waits for, how it ended, or that there was none. It never blocks anyone. */
export function FirstPassNotice({ notice, onAction }: FirstPassNoticeProps) {
  return <Notice words={wordsFor(notice)} onAction={onAction} />;
}
