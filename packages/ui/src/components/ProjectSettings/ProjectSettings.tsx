import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../Collapsible/index.ts";
import { Icon } from "../Icon/index.ts";
import { Close, File } from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { SearchSelect } from "../RepoPicker/SearchSelect.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { SettingsAdd, SettingsGroup, SettingsRow } from "../SettingsLayout/index.ts";
import { Switch } from "../Switch/index.ts";
import styles from "./ProjectSettings.module.css";

export interface ProjectCommands {
  /** runs once in each new copy, before the agent starts */
  setUp: string;
  /** behind the Run button */
  run: string;
}

export interface ProjectRepository {
  id: string;
  /** "acme/storefront" */
  name: string;
  /** inside the project's folder, or the whole path of one from elsewhere */
  path: string;
  /** added by the person, from outside the project's folder */
  fromElsewhere?: boolean;
  /** the branch new sessions start from */
  branch: string;
  branches: readonly string[];
  /** offered in new sessions */
  included: boolean;
  /** why it cannot be: "no commits yet" */
  unusable?: string;
  commands: ProjectCommands;
}

export interface ProjectFile {
  id: string;
  /** ".env.local" */
  path: string;
  /** which repository it is in, where there are several, or why it is needed */
  detail?: string;
}

type Options = readonly { value: string; label: string }[];

export interface ProjectSettingsProps {
  name: string;
  folder: string;
  onNameChange?: (name: string) => void;
  onOpenFolder?: () => void;
  onMoveFolder?: () => void;
  /** none, one, or several. With one, its branch is under Each session */
  repositories: readonly ProjectRepository[];
  onBranchChange?: (repository: string, branch: string) => void;
  onIncludedChange?: (repository: string, included: boolean) => void;
  /** looks in the folder again */
  onLookAgain?: () => void;
  onAddRepository?: () => void;
  /** what a new branch's name starts with */
  branchPrefix: string;
  branchPrefixes: Options;
  onBranchPrefixChange?: (prefix: string) => void;
  permissions: string;
  permissionModes: Options;
  onPermissionsChange?: (mode: string) => void;
  /** only what the person chose. They are not in git, so a copy would not have them */
  files: readonly ProjectFile[];
  onAddFile?: () => void;
  onRemoveFile?: (id: string) => void;
  /** for the whole project, where there are several repositories */
  commands?: ProjectCommands;
  /** Run starts in the person's own folder, and not in the session's copy */
  runInMyFolder?: boolean;
  onRunInMyFolderChange?: (on: boolean) => void;
  /** a repository's commands, or with no repository, the project's */
  onCommandsChange?: (commands: ProjectCommands, repository?: string) => void;
  /** a `ProjectNotice`, or an `ImportStatus` with newer sessions. Over everything */
  notice?: ReactNode;
  /** a `ProjectNotice` about one repository, over the list of them */
  repositoriesNotice?: ReactNode;
}

/**
 * One project's page in Settings: its folder and repositories, how each session starts, what
 * is copied into it, and the commands that set it up and run it. Changes apply at once, and
 * text applies when its field is left.
 */
export function ProjectSettings({
  name,
  folder,
  onNameChange,
  onOpenFolder,
  onMoveFolder,
  repositories,
  onBranchChange,
  onIncludedChange,
  onLookAgain,
  onAddRepository,
  branchPrefix,
  branchPrefixes,
  onBranchPrefixChange,
  permissions,
  permissionModes,
  onPermissionsChange,
  files,
  onAddFile,
  onRemoveFile,
  commands = { setUp: "", run: "" },
  runInMyFolder = false,
  onRunInMyFolderChange,
  onCommandsChange,
  notice,
  repositoriesNotice,
}: ProjectSettingsProps) {
  const several = repositories.length > 1;
  const only = several ? undefined : repositories[0];
  const example = branchPrefix + "retry-failed-payments";
  const inFolder = (
    <SettingsRow
      label="Run in my folder"
      description={`Run starts in ${folder}, and not in the session’s own copy.`}
    >
      <Switch
        checked={runInMyFolder}
        onCheckedChange={(on: boolean) => onRunInMyFolderChange?.(on)}
      />
    </SettingsRow>
  );
  return (
    <>
      {notice}
      <SettingsGroup heading="Project">
        <SettingsRow label="Name" description="Shown in the sidebar. Only for you">
          <Typed
            value={name}
            className={cn(styles.name)}
            required
            onApply={(next) => onNameChange?.(next)}
          />
        </SettingsRow>
        <SettingsRow button label="Folder" description={folder}>
          <Button variant="outline" size="sm" aria-label="Open the folder" onClick={onOpenFolder}>
            Open
          </Button>
          <Button variant="outline" size="sm" aria-label="Move… the folder" onClick={onMoveFolder}>
            Move…
          </Button>
        </SettingsRow>
        {!several && onAddRepository && (
          <SettingsAdd onClick={onAddRepository}>
            {only ? "Add another repository" : "Add a repository"}
          </SettingsAdd>
        )}
      </SettingsGroup>
      {repositoriesNotice}
      {several && (
        <SettingsGroup
          heading="Repositories"
          action={
            <Button variant="ghost" size="sm" onClick={onLookAgain}>
              Look again
            </Button>
          }
        >
          {repositories.map((repository) => (
            <Repository
              key={repository.id}
              repository={repository}
              onBranchChange={(branch) => onBranchChange?.(repository.id, branch)}
              onIncludedChange={(included) => onIncludedChange?.(repository.id, included)}
            />
          ))}
          <SettingsAdd onClick={onAddRepository}>Add one from elsewhere</SettingsAdd>
        </SettingsGroup>
      )}
      <SettingsGroup heading="Each session">
        {only && (
          <SettingsRow button label="Starts from" description="New sessions branch off here">
            <Branches
              label="Starts from"
              repository={only}
              onChange={(branch) => onBranchChange?.(only.id, branch)}
            />
          </SettingsRow>
        )}
        {repositories.length > 0 && (
          <SettingsRow
            label="Branch names"
            description={
              several
                ? `The same name in every repository, for example ${example}`
                : `Then a short title, for example ${example}`
            }
          >
            <Chosen
              value={branchPrefix}
              options={branchPrefixes}
              onChange={(prefix) => onBranchPrefixChange?.(prefix)}
            />
          </SettingsRow>
        )}
        <SettingsRow label="Permissions" description="What the agent may do without asking">
          <Chosen
            value={permissions}
            options={permissionModes}
            onChange={(mode) => onPermissionsChange?.(mode)}
          />
        </SettingsRow>
      </SettingsGroup>
      {repositories.length > 0 && (
        <SettingsGroup heading="Files to copy">
          {files.map((file) => (
            <SettingsRow
              key={file.id}
              button
              mark={<Icon icon={File} />}
              label={file.path}
              description={file.detail}
            >
              <IconButton
                icon={Close}
                size="sm"
                label={`Stop copying ${file.path}`}
                onClick={() => onRemoveFile?.(file.id)}
              />
            </SettingsRow>
          ))}
          <SettingsAdd onClick={onAddFile}>Add a file</SettingsAdd>
        </SettingsGroup>
      )}
      {several ? (
        <>
          <SettingsGroup heading="Commands for the whole project">
            <Commands
              commands={commands}
              setUp="Runs once for each session, in its folder"
              run="Behind the Run button. Leave it empty to run each repository’s own"
              onChange={(next) => onCommandsChange?.(next)}
            />
            {inFolder}
          </SettingsGroup>
          <SettingsGroup heading="Commands for one repository">
            {repositories
              .filter((repository) => repository.included)
              .map((repository) => (
                <Collapsible key={repository.id} className={cn(styles.repository)}>
                  <CollapsibleTrigger className={cn(styles.trigger)}>
                    <span className={styles.words}>
                      <span className={styles.label}>{repository.name}</span>
                      <span className={styles.summary}>
                        {[repository.commands.setUp, repository.commands.run]
                          .filter(Boolean)
                          .join(" · ") || "None yet"}
                      </span>
                    </span>
                  </CollapsibleTrigger>
                  <CollapsibleContent role="group" aria-label={repository.name}>
                    <Commands
                      commands={repository.commands}
                      setUp="Runs once in each new copy, before the agent starts"
                      run="Each session gets its own port, as $PORT"
                      onChange={(next) => onCommandsChange?.(next, repository.id)}
                    />
                  </CollapsibleContent>
                </Collapsible>
              ))}
          </SettingsGroup>
        </>
      ) : (
        <SettingsGroup heading="Commands">
          <Commands
            commands={only?.commands ?? commands}
            setUp={
              only
                ? "Runs once in each new copy, before the agent starts"
                : "Runs once for each session, in the folder"
            }
            run="Starts the app from a button in the session. Each session gets its own port, as $PORT"
            onChange={(next) =>
              only ? onCommandsChange?.(next, only.id) : onCommandsChange?.(next)
            }
          />
          {only && inFolder}
        </SettingsGroup>
      )}
    </>
  );
}

function Repository({
  repository,
  onBranchChange,
  onIncludedChange,
}: {
  repository: ProjectRepository;
  onBranchChange: (branch: string) => void;
  onIncludedChange: (included: boolean) => void;
}) {
  const { name, path, fromElsewhere, included, unusable } = repository;
  const on = included && unusable === undefined;
  let detail = path;
  if (unusable !== undefined) detail += ` · ${unusable}, so it cannot be used`;
  else if (!included) detail += " · left out, so it is not offered in new sessions";
  else if (fromElsewhere === true) detail += " · added by you";
  return (
    <SettingsRow button label={name} description={detail}>
      {on && (
        <Branches
          label={`Starts from, ${name}`}
          repository={repository}
          onChange={onBranchChange}
        />
      )}
      <Switch
        aria-label={`Use ${name} in new sessions`}
        checked={on}
        disabled={unusable !== undefined}
        onCheckedChange={(next: boolean) => onIncludedChange(next)}
      />
    </SettingsRow>
  );
}

function Branches({
  label,
  repository,
  onChange,
}: {
  label: string;
  repository: ProjectRepository;
  onChange: (branch: string) => void;
}) {
  return (
    <SearchSelect
      label={label}
      options={repository.branches}
      value={repository.branch}
      search="Find a branch"
      empty="No branches match."
      onValueChange={onChange}
    />
  );
}

function Commands({
  commands,
  setUp,
  run,
  onChange,
}: {
  commands: ProjectCommands;
  setUp: string;
  run: string;
  onChange: (commands: ProjectCommands) => void;
}) {
  return (
    <>
      <SettingsRow stacked label="Set up" description={setUp}>
        <Typed
          value={commands.setUp}
          placeholder="pnpm install"
          className={cn(styles.command)}
          onApply={(next) => onChange({ ...commands, setUp: next })}
        />
      </SettingsRow>
      <SettingsRow stacked label="Run" description={run}>
        <Typed
          value={commands.run}
          placeholder="pnpm dev"
          className={cn(styles.command)}
          onApply={(next) => onChange({ ...commands, run: next })}
        />
      </SettingsRow>
    </>
  );
}

/** A field with no Save button: it applies on Enter and when it is left, and Esc puts it back. */
function Typed({
  value,
  onApply,
  required = false,
  placeholder,
  className,
}: {
  value: string;
  onApply: (value: string) => void;
  /** left empty, it goes back to what it was */
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [typed, setTyped] = useState<string>();
  const apply = () => {
    if (typed === undefined) return;
    const next = typed.trim();
    setTyped(undefined);
    if (next !== value && !(required && next === "")) onApply(next);
  };
  return (
    <Input
      value={typed ?? value}
      placeholder={placeholder}
      spellCheck={false}
      autoComplete="off"
      className={className}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={apply}
      onKeyDown={(event) => {
        if (event.key === "Enter") apply();
        if (event.key === "Escape" && typed !== undefined) {
          // Esc leaves Settings, and not while there is something to put back
          event.preventDefault();
          setTyped(undefined);
        }
      }}
    />
  );
}

function Chosen({
  value,
  options,
  onChange,
}: {
  value: string;
  options: Options;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
