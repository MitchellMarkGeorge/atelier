import { useId, useRef, useState, type RefObject } from "react";
import { cn } from "../../lib/cn.ts";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../Alert/index.ts";
import { Button } from "../Button/index.ts";
import { Checkbox } from "../Checkbox/index.ts";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../Dialog/index.ts";
import { Icon } from "../Icon/index.ts";
import { Busy, CarryOn, Info, Problem } from "../Icon/icons.ts";
import { Marker, MarkerContent, MarkerIcon } from "../Marker/index.ts";
import styles from "./ImportSessions.module.css";

export interface FolderOfSessions {
  id: string;
  /** "acme/storefront", or the folder's own name */
  name: string;
  path: string;
  /** how many sessions the agent has for it */
  sessions: number;
  /** "yesterday", "4 days ago" */
  lastUsed: string;
  /** no git in it, so nothing in it can be rolled back */
  noGit?: boolean;
}

export interface ImportSessionsProps {
  open: boolean;
  /** the program they come from: "Claude Code" */
  program: string;
  folders: readonly FolderOfSessions[];
  /** how many days the program keeps its own */
  keptFor: number;
  /** the folders that are ticked, whose sessions are brought in */
  onImport?: (folders: string[]) => void;
  onCancel?: () => void;
}

const count = (sessions: number) => `${sessions} ${sessions === 1 ? "session" : "sessions"}`;
const total = (list: readonly FolderOfSessions[]) =>
  list.reduce((sum, folder) => sum + folder.sessions, 0);

/**
 * Brings in the sessions someone already has in the agent's own program, one folder at a time.
 * Every folder starts ticked, and the button counts what is. They are read on this computer
 * and stay where they were too.
 */
export function ImportSessions({ open, onCancel, ...props }: ImportSessionsProps) {
  const first = useRef<HTMLSpanElement>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
    >
      <DialogContent initialFocus={first} className={cn(styles.content)}>
        <Folders first={first} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function Folders({
  program,
  folders,
  keptFor,
  onImport,
  first,
}: Omit<ImportSessionsProps, "open" | "onCancel"> & {
  first: RefObject<HTMLSpanElement | null>;
}) {
  const id = useId();
  const [left, setLeft] = useState<readonly string[]>([]);
  const chosen = folders.filter((folder) => !left.includes(folder.id));
  const bringing = total(chosen);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Bring in your {program} sessions</DialogTitle>
        <DialogDescription>
          Found {total(folders)} from the last {keptFor} days. They stay in {program} too.
        </DialogDescription>
      </DialogHeader>
      <ul aria-label="Folders" className={styles.folders}>
        {folders.map((folder, index) => (
          <li key={folder.id}>
            <label className={styles.folder}>
              <Checkbox
                {...(index === 0 ? { ref: first } : {})}
                aria-labelledby={`${id}-${folder.id}-name ${id}-${folder.id}-about`}
                checked={!left.includes(folder.id)}
                onCheckedChange={(checked) =>
                  setLeft(
                    checked ? left.filter((item) => item !== folder.id) : [...left, folder.id],
                  )
                }
              />
              <span className={styles.text}>
                <span id={`${id}-${folder.id}-name`} className={styles.name}>
                  {folder.name}
                </span>
                <span id={`${id}-${folder.id}-about`} className={styles.quiet}>
                  {folder.path} · {count(folder.sessions)}
                  {folder.noGit === true && ", no git"}
                </span>
              </span>
              <span className={styles.quiet}>{folder.lastUsed}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        Atelier reads them on this computer and sends nothing anywhere. {program} deletes its own
        after {keptFor} days. Atelier keeps these.
      </p>
      <DialogFooter>
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button
          disabled={bringing === 0}
          onClick={() => onImport?.(chosen.map((folder) => folder.id))}
        >
          {bringing === 0 ? "Bring in sessions" : `Bring in ${count(bringing)}`}
        </Button>
      </DialogFooter>
    </>
  );
}

export interface UnreadSession {
  id: string;
  /** its first words, or its file */
  name: string;
  /** why: "Its file is cut off half way" */
  reason: string;
}

export type ImportState =
  | { kind: "reading"; done: number; total: number }
  /** the rest are here */
  | { kind: "some-unread"; unread: readonly UnreadSession[]; brought: number }
  /** used in the terminal since. `where`: "acme/storefront" */
  | { kind: "newer"; sessions: number; where: string };

export interface ImportStatusProps {
  state: ImportState;
  program: string;
  onStop?: () => void;
  onBringIn?: () => void;
}

/**
 * How bringing them in is going. It takes the place of the offer under the message box, and
 * nothing waits for it. Newer sessions are offered in the project's settings.
 */
export function ImportStatus({ state, program, onStop, onBringIn }: ImportStatusProps) {
  const [shown, setShown] = useState(false);
  const list = useId();
  if (state.kind === "reading") {
    return (
      <Alert role="status">
        <Icon icon={Busy} className={cn(styles.busy)} />
        <AlertTitle>
          Reading {state.done} of {count(state.total)}
        </AlertTitle>
        <AlertDescription>You can start working now.</AlertDescription>
        <AlertAction beside>
          <Button variant="outline" size="sm" onClick={onStop}>
            Stop
          </Button>
        </AlertAction>
      </Alert>
    );
  }
  if (state.kind === "newer") {
    return (
      <Alert role="status">
        <Icon icon={Info} />
        <AlertTitle>
          {state.sessions} newer {state.sessions === 1 ? "session" : "sessions"} in {program}
        </AlertTitle>
        <AlertDescription>In {state.where}, since you brought the others in.</AlertDescription>
        <AlertAction beside>
          <Button variant="outline" size="sm" onClick={onBringIn}>
            Bring {state.sessions === 1 ? "it" : "them"} in
          </Button>
        </AlertAction>
      </Alert>
    );
  }
  return (
    <Alert role="status" variant="warning">
      <Icon icon={Problem} />
      <AlertTitle>{count(state.unread.length)} could not be read</AlertTitle>
      <AlertDescription>
        {state.brought === 1 ? "The other one is" : `The other ${state.brought} are`} here.
        {shown && (
          <ul id={list} className={styles.unread}>
            {state.unread.map((session) => (
              <li key={session.id}>
                <span className={styles.name}>{session.name}</span>
                <span className={styles.quiet}>{session.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </AlertDescription>
      <AlertAction beside>
        <Button
          variant="outline"
          size="sm"
          aria-expanded={shown}
          aria-controls={shown ? list : undefined}
          onClick={() => setShown(!shown)}
        >
          {shown ? "Hide them" : "See which"}
        </Button>
      </AlertAction>
    </Alert>
  );
}

export interface BroughtInProps {
  program: string;
  /** "yesterday at 16:20" */
  lastUsed: string;
}

/** The line in the conversation where what came along ends, and what is new begins. */
export function BroughtIn({ program, lastUsed }: BroughtInProps) {
  return (
    <Marker>
      <MarkerIcon>
        <Icon icon={CarryOn} size={14} />
      </MarkerIcon>
      <MarkerContent>
        Brought in from {program} · last used {lastUsed}
      </MarkerContent>
    </Marker>
  );
}
