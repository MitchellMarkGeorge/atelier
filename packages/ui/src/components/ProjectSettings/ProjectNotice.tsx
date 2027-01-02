import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../Alert/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, Busy, Directory, Info, Problem, type IconComponent } from "../Icon/icons.ts";
import styles from "./ProjectSettings.module.css";

export type ProjectNoticeKind =
  | { kind: "looking"; folder: string }
  | { kind: "none" }
  /** a repository that was not there the last time */
  | { kind: "new"; name: string }
  | { kind: "not-a-repository"; path: string }
  | { kind: "already-here"; name: string }
  | { kind: "own-project"; name: string }
  | { kind: "folder-moved"; folder: string; sessions: number }
  | { kind: "repository-gone"; name: string }
  /** one that was just left out, and sessions still use */
  | { kind: "in-use"; name: string; sessions: number };

export type ProjectNoticeAction =
  | "stop"
  | "look-again"
  | "add"
  | "choose-again"
  | "find"
  | "leave-out";

interface Words {
  icon: IconComponent;
  variant?: ComponentProps<typeof Alert>["variant"];
  title: string;
  detail: ReactNode;
  actions?: readonly [ProjectNoticeAction, string][];
}

function wordsFor(notice: ProjectNoticeKind): Words {
  switch (notice.kind) {
    case "looking":
      return {
        icon: Busy,
        title: `Looking in ${notice.folder}`,
        detail: "Up to two folders down.",
        actions: [["stop", "Stop"]],
      };
    case "none":
      return {
        icon: Directory,
        title: "No repositories here",
        detail: "Sessions work in the folder itself, one at a time, with no rollback.",
        actions: [["look-again", "Look again"]],
      };
    case "new":
      return {
        icon: Add,
        title: `${notice.name} is new in this folder`,
        detail:
          "It is left out until you add it, here or in the repositories menu. Nothing you did not choose is changed.",
        actions: [["add", "Add it"]],
      };
    case "not-a-repository":
      return {
        icon: Directory,
        title: `${notice.path} is not a repository`,
        detail: "Choose the folder that has the repository in it.",
        actions: [["choose-again", "Choose again"]],
      };
    case "already-here":
      return {
        icon: Info,
        title: `This is ${notice.name}, which is already here`,
        detail: "A second copy of the same repository would be the same one.",
      };
    case "own-project":
      return {
        icon: Info,
        title: `${notice.name} is also a project of its own`,
        detail: "It can be in both. Sessions in one do not touch the other.",
      };
    case "folder-moved":
      return {
        icon: Problem,
        variant: "destructive",
        title: `${notice.folder} is not there any more`,
        detail:
          notice.sessions === 1
            ? "Its 1 session is safe. New ones wait until you say where it went."
            : `Its ${notice.sessions} sessions are safe. New ones wait until you say where it went.`,
        actions: [["find", "Find it"]],
      };
    case "repository-gone":
      return {
        icon: Problem,
        variant: "warning",
        title: `${notice.name} is not in its folder`,
        detail: "New sessions start without it.",
        actions: [
          ["find", "Find it"],
          ["leave-out", "Leave it out"],
        ],
      };
    default:
      return {
        icon: Info,
        title:
          notice.sessions === 1
            ? `1 session is using ${notice.name}`
            : `${notice.sessions} sessions are using ${notice.name}`,
        detail:
          notice.sessions === 1
            ? "It keeps it. Only new sessions start without it."
            : "They keep it. Only new sessions start without it.",
      };
  }
}

export interface ProjectNoticeProps {
  notice: ProjectNoticeKind;
  onAction?: (action: ProjectNoticeAction) => void;
}

/** Something about the project's folder or its repositories, over the settings it is about. */
export function ProjectNotice({ notice, onAction }: ProjectNoticeProps) {
  const { icon, variant, title, detail, actions = [] } = wordsFor(notice);
  return (
    <Alert role="status" {...(variant === undefined ? {} : { variant })}>
      <Icon icon={icon} className={cn(notice.kind === "looking" && styles.busy)} />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{detail}</AlertDescription>
      {actions.length > 0 && (
        <AlertAction beside>
          {actions.map(([action, label]) => (
            <Button key={action} variant="outline" size="sm" onClick={() => onAction?.(action)}>
              {label}
            </Button>
          ))}
        </AlertAction>
      )}
    </Alert>
  );
}
