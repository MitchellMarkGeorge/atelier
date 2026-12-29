import { Notice, type NoticeWords } from "../Alert/index.ts";
import { Directory, Merged, Problem, RollBack, Soon } from "../Icon/icons.ts";

export type MergeNoticeKind =
  /** how it was merged. `commit`: "b81f6c3" */
  | { kind: "merged-by"; number: string; by: string; at: string; into: string; commit: string }
  | { kind: "another-branch"; into: string; usual: string }
  /** there is no GitHub command-line tool, and the commits were found by fetching */
  | { kind: "found"; into: string }
  /** in a project with several repositories, once the last one is in */
  | { kind: "all-merged"; count: number }
  /** the tidying waits */
  | { kind: "turn-running"; number: string }
  | { kind: "open-in-editor" }
  /** `by`: "node, process 4127". `size`: "1.2 GB" */
  | { kind: "in-use"; by: string; size: string }
  /** later, on GitHub */
  | { kind: "reverted"; number: string; by: string; with: string };

export type MergeNoticeAction = "stop-turn" | "remove-now" | "stop-and-tidy" | "follow-up";

function wordsFor(notice: MergeNoticeKind): NoticeWords<MergeNoticeAction> {
  switch (notice.kind) {
    case "merged-by":
      return {
        icon: Merged,
        good: true,
        title: `${notice.by} merged ${notice.number} at ${notice.at}`,
        detail: `It is in ${notice.into} as ${notice.commit}.`,
      };
    case "another-branch":
      return {
        icon: Merged,
        good: true,
        title: `Merged into ${notice.into}, not ${notice.usual}`,
        detail: "That is where the pull request was pointing.",
      };
    case "found":
      return {
        icon: Merged,
        good: true,
        title: `Your commits have reached ${notice.into}`,
        detail: "Atelier saw this by fetching. Who merged it, and when, is on GitHub.",
      };
    case "all-merged":
      return {
        icon: Merged,
        good: true,
        title: `${notice.count === 2 ? "Both" : `All ${notice.count}`} merged. This session is finished`,
        detail: `This session’s copies of ${notice.count === 2 ? "both" : `all ${notice.count}`} repositories and its checkpoints were cleared away. The conversation stays.`,
      };
    case "turn-running":
      return {
        icon: Soon,
        title: `${notice.number} was merged. Tidies up when this turn ends`,
        detail: "Then asks what to do with anything new.",
        actions: [["stop-turn", "Stop the turn"]],
      };
    case "open-in-editor":
      return {
        icon: Directory,
        variant: "warning",
        title: "Your editor still has this session’s copy open",
        detail: "It is removed once you close that window.",
        actions: [["remove-now", "Remove it now"]],
      };
    case "in-use":
      return {
        icon: Problem,
        variant: "warning",
        title: "Something is still using the copy",
        detail: `${notice.by}. ${notice.size} stays until it stops.`,
        actions: [["stop-and-tidy", "Stop it and tidy up"]],
      };
    default:
      return {
        icon: RollBack,
        variant: "warning",
        title: `${notice.number} was reverted by ${notice.with}`,
        detail: `${notice.by} did this on GitHub. The session is still finished; a follow-up can bring the work back.`,
        actions: [["follow-up", "Start a follow-up"]],
      };
  }
}

export interface MergeNoticeProps {
  notice: MergeNoticeKind;
  onAction?: (action: MergeNoticeAction) => void;
}

/** How a session's pull request was merged, or what its tidying waits for. */
export function MergeNotice({ notice, onAction }: MergeNoticeProps) {
  return <Notice words={wordsFor(notice)} onAction={onAction} />;
}
