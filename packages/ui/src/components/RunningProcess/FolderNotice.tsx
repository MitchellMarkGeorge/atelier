import { Notice, type NoticeWords } from "../Alert/index.ts";
import { Check, Problem, Unsure } from "../Icon/icons.ts";

export type FolderNoticeKind =
  /** before: the folder has work of its own in it */
  | { kind: "has-changes"; changes: number }
  /** another session runs there: its title */
  | { kind: "in-use"; session: string }
  | { kind: "starting"; folder: string; command: string }
  /** after it stopped */
  | { kind: "back"; branch: string }
  | { kind: "changed-there"; files: number }
  /** it was cut short */
  | { kind: "left-behind"; command: string }
  | { kind: "stuck"; branch: string };

export type FolderNoticeAction =
  | "see-changes"
  | "switch-here"
  | "stop"
  | "undo"
  | "bring-in"
  | "put-back"
  | "try-again";

function wordsFor(notice: FolderNoticeKind): NoticeWords<FolderNoticeAction> {
  switch (notice.kind) {
    case "has-changes":
      return {
        icon: Problem,
        variant: "warning",
        title: `Your folder has ${notice.changes} uncommitted ${notice.changes === 1 ? "change" : "changes"}`,
        detail: `Commit ${notice.changes === 1 ? "it" : "them"} or put ${notice.changes === 1 ? "it" : "them"} aside first. Atelier does not touch ${notice.changes === 1 ? "it" : "them"}.`,
        actions: [["see-changes", notice.changes === 1 ? "See it" : "See them"]],
      };
    case "in-use":
      return {
        icon: Unsure,
        title: `${notice.session} is running in your folder`,
        detail: "One session at a time.",
        actions: [["switch-here", "Switch to this one"]],
      };
    case "starting":
      return {
        title: `Putting this session’s changes in ${notice.folder}`,
        detail: `Then ${notice.command}.`,
        actions: [["stop", "Stop"]],
      };
    case "back":
      return {
        icon: Check,
        good: true,
        title: `Your folder is back on ${notice.branch}`,
        detail: "As it was before.",
      };
    case "changed-there":
      return {
        icon: Problem,
        variant: "warning",
        title: `You changed ${notice.files} ${notice.files === 1 ? "file" : "files"} in your folder while it ran`,
        detail: `Bring ${notice.files === 1 ? "it" : "them"} into the session, or undo ${notice.files === 1 ? "it" : "them"}. Then your folder goes back.`,
        actions: [
          ["undo", notice.files === 1 ? "Undo it" : "Undo them"],
          ["bring-in", notice.files === 1 ? "Bring it in" : "Bring them in"],
        ],
      };
    case "left-behind":
      return {
        icon: Problem,
        variant: "warning",
        title: "Your folder still has changes from this session",
        detail: `Atelier closed while ${notice.command} was running there.`,
        actions: [["put-back", "Put it back"]],
      };
    default:
      return {
        icon: Problem,
        variant: "destructive",
        title: `Your folder could not go back to ${notice.branch}`,
        detail: "Another program is using it. Your own commits are safe.",
        actions: [["try-again", "Try again"]],
      };
  }
}

export interface FolderNoticeProps {
  notice: FolderNoticeKind;
  onAction?: (action: FolderNoticeAction) => void;
}

/**
 * The person's own folder, before, while and after a session runs in it: what is in the way,
 * and whether it is back as it was.
 */
export function FolderNotice({ notice, onAction }: FolderNoticeProps) {
  return <Notice words={wordsFor(notice)} onAction={onAction} />;
}
