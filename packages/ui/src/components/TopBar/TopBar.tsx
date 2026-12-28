import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Badge } from "../Badge/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Branch,
  Close,
  Directory,
  Expand,
  Maximise,
  Minimise,
  PullRequest,
  type IconComponent,
} from "../Icon/icons.ts";
import { Separator } from "../Separator/index.ts";
import styles from "./TopBar.module.css";

export interface TopBarProps extends ComponentProps<"header"> {
  /** the line under the strip. Home has none */
  hairline?: boolean;
}

/**
 * The strip at the top of a sheet. On the conversation it names the session and holds what is
 * true of the whole session: its branch, its people, and Share, Request review and Mark ready
 * as icon buttons. A Settings page uses it for its name, and Home leaves it empty. It never
 * scrolls. In the desktop app its empty part moves the window; its controls never do.
 */
export function TopBar({ hairline = true, className, ...props }: TopBarProps) {
  return (
    <header
      data-slot="top-bar"
      data-hairline={hairline || undefined}
      className={cn(styles.bar, className)}
      {...props}
    />
  );
}

export interface TopBarTitleProps extends Omit<ComponentProps<"button">, "children"> {
  /** the session's title */
  children: string;
  /** the title is being renamed in place. Left out, a double-click starts it */
  renaming?: boolean;
  onRenamingChange?: (renaming: boolean) => void;
  /** takes the new title. Without it the title cannot be renamed */
  onRename?: (title: string) => void;
}

/**
 * The session's title and a chevron, as one button: the page's `h1`, and the trigger of the
 * session menu (`<DropdownMenuTrigger render={<TopBarTitle>…</TopBarTitle>} />`). A
 * double-click renames it in place: Enter keeps the new title and Esc leaves the old one.
 */
export function TopBarTitle({
  children,
  renaming,
  onRenamingChange,
  onRename,
  className,
  onDoubleClick,
  ...props
}: TopBarTitleProps) {
  const [inner, setInner] = useState(false);
  const isRenaming = (renaming ?? inner) && onRename !== undefined;
  const setRenaming = (next: boolean) => {
    setInner(next);
    onRenamingChange?.(next);
  };
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isRenaming) input.current?.select();
  }, [isRenaming]);

  if (isRenaming) {
    const keep = (title: string) => {
      if (title.trim() !== "" && title !== children) onRename(title.trim());
      setRenaming(false);
    };
    return (
      <h1 className={styles.heading}>
        <input
          ref={input}
          aria-label="Session title"
          defaultValue={children}
          className={styles.rename}
          onBlur={(event) => keep(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") keep(event.currentTarget.value);
            else if (event.key === "Escape") setRenaming(false);
          }}
        />
      </h1>
    );
  }
  return (
    <h1 className={styles.heading}>
      <button
        type="button"
        data-slot="top-bar-title"
        className={cn(styles.title, className)}
        onDoubleClick={(event) => {
          onDoubleClick?.(event);
          if (onRename) setRenaming(true);
        }}
        {...props}
      >
        <span className={styles.titleText}>{children}</span>
        <span className={styles.chevron}>
          <Icon icon={Expand} />
        </span>
      </button>
    </h1>
  );
}

/** A page's name in the strip, where there is no menu: "Settings". */
export function TopBarHeading({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      data-slot="top-bar-heading"
      className={cn(styles.heading, styles.name, className)}
      {...props}
    />
  );
}

const BRANCH_ICON: Record<NonNullable<TopBarBranchProps["kind"]>, IconComponent> = {
  branch: Branch,
  folder: Directory,
  pullRequest: PullRequest,
};
const BRANCH_WORD: Record<NonNullable<TopBarBranchProps["kind"]>, string> = {
  branch: "Branch",
  folder: "Branch, in your own folder",
  pullRequest: "Branch, carrying on a pull request",
};

export interface TopBarBranchProps extends Omit<ComponentProps<"button">, "children"> {
  /** the branch and nothing else, or "2 repositories" */
  children: ReactNode;
  /**
   * `folder` when the agent works in the person's own folder, `pullRequest` when it carries on
   * with one
   */
  kind?: "branch" | "folder" | "pullRequest";
}

/**
 * The branch the session works on. With `onClick` it is a button, for the list of repositories
 * when there are several.
 */
export function TopBarBranch({
  children,
  kind = "branch",
  className,
  ...props
}: TopBarBranchProps) {
  const content = (
    <>
      <Icon icon={BRANCH_ICON[kind]} />
      <span className={styles.srOnly}>{BRANCH_WORD[kind]}: </span>
      <span className={styles.branchText}>{children}</span>
    </>
  );
  return props.onClick ? (
    <Badge
      variant="outline"
      className={cn(styles.branch, styles.branchButton, className)}
      render={<button type="button" {...props} />}
    >
      {content}
    </Badge>
  ) : (
    <Badge variant="outline" data-slot="top-bar-branch" className={cn(styles.branch, className)}>
      {content}
    </Badge>
  );
}

/**
 * The empty part of the strip. It pushes what follows to the right, moves the window in the
 * desktop app, and never shrinks below 64px, so there is always somewhere to take hold.
 */
export function TopBarSpacer({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="top-bar-spacer" className={cn(styles.spacer, className)} {...props} />;
}

type WindowButton = "minimise" | "maximise" | "close";
const WINDOW_BUTTONS: Record<WindowButton, { label: string; icon: IconComponent }> = {
  minimise: { label: "Minimise", icon: Minimise },
  maximise: { label: "Maximise", icon: Maximise },
  close: { label: "Close window", icon: Close },
};

export interface TopBarWindowButtonsProps extends Omit<ComponentProps<"span">, "children"> {
  /** the ones the desktop shows, in its order */
  buttons?: readonly WindowButton[];
  onPress?: (button: WindowButton) => void;
}

/**
 * The window's own buttons on Linux, where Atelier draws them: they end the strip of whichever
 * sheet touches the right edge, after a divider, and come last in the tab order.
 */
export function TopBarWindowButtons({
  buttons = ["minimise", "maximise", "close"],
  onPress,
  className,
  ...props
}: TopBarWindowButtonsProps) {
  return (
    <>
      <Separator orientation="vertical" className={styles.divider} />
      <span data-slot="top-bar-window-buttons" className={cn(styles.window, className)} {...props}>
        {buttons.map((button) => (
          <button
            key={button}
            type="button"
            aria-label={WINDOW_BUTTONS[button].label}
            title={WINDOW_BUTTONS[button].label}
            className={styles.windowButton}
            onClick={() => onPress?.(button)}
          >
            <Icon icon={WINDOW_BUTTONS[button].icon} size={12} />
          </button>
        ))}
      </span>
    </>
  );
}
