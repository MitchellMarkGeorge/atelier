import { useState } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Checkbox } from "../Checkbox/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Add,
  Branch,
  CarryOn,
  Clone,
  Directory,
  EarlierCopy,
  Expand,
  PullRequest,
  Repositories,
  type IconComponent,
} from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { PickerMenu, PickerPill, type PickerGroup } from "./PickerMenu.tsx";
import styles from "./RepoPicker.module.css";

export interface Project {
  id: string;
  /** "acme/storefront", or the folder's name when it holds several */
  name: string;
  /** where it is: "~/code/storefront" */
  path: string;
  /** how many repositories the folder holds, when there are several */
  repositories?: number;
}

export interface RemoteRepository {
  id: string;
  name: string;
  /** how much of it is cloned, from 0 to 100, once cloning has started */
  progress?: number;
}

export interface ProjectPickerProps {
  /** the projects on this computer */
  projects: readonly Project[];
  /** the chosen one. Left out, the pill says "Choose a folder" */
  project?: string;
  onProjectChange?: (id: string) => void;
  /** on GitHub and not on this computer. Choosing one starts a clone */
  remote?: readonly RemoteRepository[];
  onClone?: (id: string) => void;
  /** opens the system's folder chooser */
  onAddProject?: () => void;
  /** where it is looking for repositories: "~/code/shop". Typing still works */
  lookingIn?: string;
  /** the computer with the projects is offline: the list can be read and not changed */
  offline?: string;
}

/**
 * Which project a new session works in. A project is a folder with one repository or several,
 * so nothing says "repository" until there are two. The menu has the projects on this
 * computer, repositories on GitHub that are not cloned, and "Add project…".
 */
export function ProjectPicker({
  projects,
  project,
  onProjectChange,
  remote = [],
  onClone,
  onAddProject,
  lookingIn,
  offline,
}: ProjectPickerProps) {
  const current = projects.find((item) => item.id === project);
  const locked = offline !== undefined;
  return (
    <PickerPill icon={Directory} meaning="Project" value={current?.name ?? "Choose a folder"}>
      {(close) => (
        <PickerMenu
          search="Find a project"
          empty="No projects match."
          notice={offline ?? (lookingIn === undefined ? undefined : `Looking in ${lookingIn}`)}
          groups={[
            {
              value: "projects",
              heading: "Projects",
              items: projects.map((item) => ({
                id: item.id,
                label: item.name,
                icon: Directory,
                description:
                  item.repositories === undefined
                    ? item.path
                    : `${item.path} · ${item.repositories} repositories`,
                chosen: item.id === project,
                disabled: locked,
                onChoose: () => {
                  onProjectChange?.(item.id);
                  close();
                },
              })),
            },
            {
              value: "remote",
              heading: "On GitHub, not cloned",
              items: remote.map((item) => ({
                id: item.id,
                label: item.name,
                icon: Clone,
                end: item.progress === undefined ? "Clone" : `Cloning, ${item.progress}%`,
                ...(item.progress === undefined ? {} : { progress: item.progress }),
                disabled: locked || item.progress !== undefined,
                onChoose: () => onClone?.(item.id),
              })),
            },
            {
              value: "Add",
              items:
                onAddProject && !locked
                  ? [
                      {
                        id: "add-project",
                        label: "Add project…",
                        icon: Add,
                        description: "A folder with one repository, or several",
                        keys: "⌘O",
                        always: true,
                        onChoose: () => {
                          onAddProject();
                          close();
                        },
                      },
                    ]
                  : [],
            },
          ]}
        />
      )}
    </PickerPill>
  );
}

/**
 * Where a session starts. `new` is a new branch from `branch`, in a copy of its own. `folder` is
 * the person's own files, on the branch they have open. `carryOn` goes on with a branch, a pull
 * request, a copy an earlier session left or a pasted link.
 */
export type StartingPoint =
  | { kind: "new"; branch: string }
  | { kind: "folder"; branch: string }
  | { kind: "carryOn"; branch: string; id: string };

export interface CarryOnOption {
  id: string;
  /** its title, or the branch's name */
  name: string;
  /** the branch the pill then shows */
  branch: string;
  kind: "pullRequest" | "branch" | "copy";
  /** "#471 · yours, waiting for changes" */
  description?: string;
  /** when it last changed: "2h" */
  time?: string;
  /** Git lets a branch be open in one place: this one is open in the person's folder */
  inYourFolder?: boolean;
}

export interface BranchPickerProps {
  value: StartingPoint;
  onValueChange?: (value: StartingPoint) => void;
  /** the branches to start from. The default one comes first */
  branches: readonly string[];
  /** the branch open in the person's own folder. Left out, "My folder" is not offered */
  folderBranch?: string;
  /** your pull requests, then branches, then copies earlier sessions left */
  carryOn?: readonly CarryOnOption[];
  /** GitHub cannot be reached: "Starts from the last fetch, 2 hours ago" */
  notice?: string;
}

const START: Record<StartingPoint["kind"], { icon: IconComponent; meaning: string }> = {
  new: { icon: Branch, meaning: "Starts from" },
  folder: { icon: Directory, meaning: "In your folder, on" },
  carryOn: { icon: PullRequest, meaning: "Carrying on with" },
};
const CARRY_ON: Record<CarryOnOption["kind"], { icon: IconComponent; heading: string }> = {
  pullRequest: { icon: PullRequest, heading: "Pull requests" },
  branch: { icon: Branch, heading: "Branches" },
  copy: { icon: EarlierCopy, heading: "Earlier copies" },
};
const LINK = /^https?:\/\/\S+$/;

/**
 * Where the agent works and what it starts from. The pill shows only the branch, and its icon
 * says the rest: a branch for a new one, a folder for the person's own folder, a pull request
 * when carrying on. A session works in its own copy on a new branch unless the person chooses
 * otherwise. "Carry on with…" changes the list in place, and takes a pasted link.
 */
export function BranchPicker({
  value,
  onValueChange,
  branches,
  folderBranch,
  carryOn = [],
  notice,
}: BranchPickerProps) {
  const [view, setView] = useState<"start" | "carryOn" | CarryOnOption>("start");
  const [typed, setTyped] = useState("");
  const { icon, meaning } = START[value.kind];
  const firstBranch = branches[0];

  const menu = (close: () => void) => {
    const choose = (next: StartingPoint) => () => {
      onValueChange?.(next);
      close();
    };
    const show = (next: typeof view) => () => {
      setView(next);
      setTyped("");
    };

    if (typeof view === "object") {
      return (
        <PickerMenu
          key={view.id}
          search="What to do with it"
          empty="Nothing matches."
          notice={`${view.name} is open in your folder`}
          groups={[
            {
              value: "What to do with it",
              items: [
                {
                  id: "there",
                  label: "Work there",
                  icon: Directory,
                  description: "In your own files",
                  onChoose: choose({ kind: "folder", branch: view.branch }),
                },
                {
                  id: "from",
                  label: "New branch from it",
                  icon: Branch,
                  description: "In a separate copy",
                  onChoose: choose({ kind: "new", branch: view.branch }),
                },
              ],
            },
          ]}
        />
      );
    }

    if (view === "carryOn") {
      const link = typed.trim();
      return (
        <PickerMenu
          key="carryOn"
          search="Find a branch, or paste a link"
          empty="No branches or pull requests match."
          onSearchChange={setTyped}
          groups={[
            {
              value: "The link you pasted",
              items: LINK.test(link)
                ? [
                    {
                      id: "link",
                      label: link,
                      icon: PullRequest,
                      always: true,
                      onChoose: choose({ kind: "carryOn", branch: link, id: link }),
                    },
                  ]
                : [],
            },
            ...(["pullRequest", "branch", "copy"] as const).map((kind): PickerGroup => ({
              value: kind,
              heading: CARRY_ON[kind].heading,
              items: carryOn
                .filter((option) => option.kind === kind)
                .map((option) => ({
                  id: option.id,
                  label: option.name,
                  icon: CARRY_ON[kind].icon,
                  ...(option.description === undefined ? {} : { description: option.description }),
                  ...(option.inYourFolder
                    ? { end: "in your folder" }
                    : option.time === undefined
                      ? {}
                      : { end: option.time }),
                  chosen: value.kind === "carryOn" && value.id === option.id,
                  onChoose: option.inYourFolder
                    ? show(option)
                    : choose({ kind: "carryOn", branch: option.branch, id: option.id }),
                })),
            })),
          ]}
        />
      );
    }

    return (
      <PickerMenu
        key="start"
        search="Find a branch"
        empty="No branches match."
        {...(notice === undefined ? {} : { notice })}
        groups={[
          {
            value: "where",
            heading: "Where Claude works",
            items: [
              ...(firstBranch === undefined
                ? []
                : [
                    {
                      id: "where-copy",
                      label: "A separate copy",
                      icon: Branch,
                      description: "On its own branch. Your folder stays as it is",
                      chosen: value.kind !== "folder",
                      onChoose: choose(
                        value.kind === "folder" ? { kind: "new", branch: firstBranch } : value,
                      ),
                    },
                  ]),
              ...(folderBranch === undefined
                ? []
                : [
                    {
                      id: "where-folder",
                      label: "My folder",
                      icon: Directory,
                      description: "Your own files, on the branch you have open",
                      chosen: value.kind === "folder",
                      onChoose: choose({ kind: "folder", branch: folderBranch }),
                    },
                  ]),
            ],
          },
          {
            value: "from",
            heading: "Start from",
            items: branches.map((branch, index) => ({
              id: `from-${branch}`,
              label: branch,
              icon: Branch,
              ...(index === 0 ? { description: "Default branch" } : {}),
              chosen: value.kind === "new" && value.branch === branch,
              onChoose: choose({ kind: "new", branch }),
            })),
          },
          {
            value: "Something already begun",
            items:
              carryOn.length === 0
                ? []
                : [
                    {
                      id: "carry-on",
                      label: "Carry on with a branch or pull request…",
                      icon: CarryOn,
                      always: true,
                      onChoose: show("carryOn"),
                    },
                  ],
          },
        ]}
      />
    );
  };

  return (
    <PickerPill
      icon={icon}
      meaning={meaning}
      value={value.branch}
      onOpenChange={(open) => {
        if (open) {
          setView("start");
          setTyped("");
        }
      }}
    >
      {menu}
    </PickerPill>
  );
}

/** In place of the branch for a folder without git. It explains itself when opened. */
export function NoGitPill() {
  return (
    <PickerPill icon={Directory} meaning="Branch" value="No git">
      {() => (
        <p className={styles.explanation}>
          This folder does not use git, so Claude works in your own files and there is no copy to go
          back to. Run <code>git init</code> in it to work on branches.
        </p>
      )}
    </PickerPill>
  );
}

export interface SessionRepository {
  id: string;
  name: string;
  /** it is in the session */
  included: boolean;
  /** what its copy starts from */
  branch: string;
  branches: readonly string[];
  /** why it cannot be ticked: "No commits yet" */
  unavailable?: string;
}

export interface RepositoriesPickerProps {
  repositories: readonly SessionRepository[];
  onIncludedChange?: (id: string, included: boolean) => void;
  onBranchChange?: (id: string, branch: string) => void;
  onAddFromElsewhere?: () => void;
}

/** with more than this many, a search box sits on top */
const SEARCH_ABOVE = 8;

/**
 * Which of a project's repositories are in the session, in place of the branch picker when the
 * project has several: a checkbox and a starting branch for each. The pill says how many are
 * ticked, and with one ticked it names it.
 */
export function RepositoriesPicker({
  repositories,
  onIncludedChange,
  onBranchChange,
  onAddFromElsewhere,
}: RepositoriesPickerProps) {
  const [query, setQuery] = useState("");
  const included = repositories.filter((repository) => repository.included);
  const only = included.length === 1 ? included[0] : undefined;
  const value =
    only?.name ?? (included.length === 0 ? "No repositories" : `${included.length} repositories`);
  const shown = repositories.filter((repository) =>
    repository.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <PickerPill
      icon={Repositories}
      meaning="In this session"
      value={value}
      onOpenChange={() => setQuery("")}
    >
      {(close) => (
        <div className={styles.repositories}>
          {repositories.length > SEARCH_ABOVE && (
            <Input
              type="search"
              aria-label="Find a repository"
              placeholder="Find a repository"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          <ul aria-label="Repositories in this session" className={styles.repositoryList}>
            {shown.map((repository) => (
              <li key={repository.id} className={styles.repository}>
                <label className={cn(styles.repositoryName)}>
                  <Checkbox
                    checked={repository.included}
                    disabled={repository.unavailable !== undefined}
                    onCheckedChange={(checked) => onIncludedChange?.(repository.id, checked)}
                  />
                  <span className={styles.name}>{repository.name}</span>
                </label>
                {repository.unavailable !== undefined && (
                  <span className={styles.end}>{repository.unavailable}</span>
                )}
                {repository.included && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`${repository.name} starts from ${repository.branch}`}
                        />
                      }
                    >
                      {repository.branch}
                      <Icon icon={Expand} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuRadioGroup
                        value={repository.branch}
                        onValueChange={(branch: string) => onBranchChange?.(repository.id, branch)}
                      >
                        {repository.branches.map((branch) => (
                          <DropdownMenuRadioItem key={branch} value={branch}>
                            {branch}
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className={styles.explanation}>No repositories match.</p>}
          {onAddFromElsewhere && (
            <Button
              variant="ghost"
              size="sm"
              className={cn(styles.elsewhere)}
              onClick={() => {
                onAddFromElsewhere();
                close();
              }}
            >
              <Icon icon={Add} />
              Add one from elsewhere…
            </Button>
          )}
          <p className={styles.footnote}>
            Each gets its own branch with the same name. Your checkouts stay as they are.
          </p>
        </div>
      )}
    </PickerPill>
  );
}
