import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalPromise,
  HeldApprovalReason,
  HeldApprovalTitle,
} from "../HeldApproval/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  AskAgent,
  Directory,
  Expand,
  Files,
  Link,
  Regenerate,
  RollBack,
  Stop,
  TerminalView,
} from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./RunningProcess.module.css";

export type ProcessState = "starting" | "running" | "stopped" | "failed";

const STATE: Record<ProcessState, { dot: StatusDotState; word: string }> = {
  starting: { dot: "working", word: "starting" },
  running: { dot: "done", word: "running" },
  stopped: { dot: "idle", word: "stopped" },
  failed: { dot: "failed", word: "failed" },
};

export interface RunningProcessProps {
  /** "pnpm dev" */
  command: string;
  state: ProcessState;
  /** the person's own folder, when it runs there: "~/code/storefront". Left out, the session's copy */
  folder?: string;
  /** what it answers at: "localhost:3000" */
  address?: string;
  /** how long it has run: "6m" */
  elapsed?: string;
  onOpen?: () => void;
  onSeeOutput?: () => void;
  /** where it runs in the person's folder, this puts the folder back too */
  onStop?: () => void;
  onStart?: () => void;
  /** it is stopped, and can run in the person's own folder */
  onRunInFolder?: () => void;
}

/**
 * Something the session runs, like a dev server, in the row under the message box: what it is
 * and where. Its menu opens the page it serves, shows its output and stops it. One that has
 * stopped stays, so it can be started again.
 */
export function RunningProcess({
  command,
  state,
  folder,
  address,
  elapsed,
  onOpen,
  onSeeOutput,
  onStop,
  onStart,
  onRunInFolder,
}: RunningProcessProps) {
  const { dot, word } = STATE[state];
  const live = state === "starting" || state === "running";
  const about = [
    folder === undefined ? "In this session’s copy" : `In ${folder}`,
    state === "running" ? address : word,
  ]
    .filter((part) => part !== undefined)
    .join(" · ");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className={styles.trigger} />}>
        <Icon icon={TerminalView} />
        <span className={styles.command}>{command}</span>
        <span className={styles.where}>
          · {state === "running" && folder !== undefined ? "in your folder" : word}
        </span>
        <Icon icon={Expand} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className={cn(styles.menu)}>
        <div className={styles.head}>
          <StatusDot state={dot} />
          <span className={styles.words}>
            <span className={styles.name}>{command}</span>
            <span className={styles.about}>
              {about}
              {elapsed !== undefined && `, for ${elapsed}`}
            </span>
          </span>
        </div>
        <DropdownMenuSeparator />
        {state === "running" && address !== undefined && (
          <DropdownMenuItem onClick={onOpen}>
            <Icon icon={Link} />
            Open {address}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={onSeeOutput}>
          <Icon icon={Files} />
          See output
        </DropdownMenuItem>
        {live ? (
          <DropdownMenuItem onClick={onStop}>
            <Icon icon={folder === undefined ? Stop : RollBack} />
            {folder === undefined ? "Stop" : "Stop, and put my folder back"}
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onClick={onStart}>
              <Icon icon={Regenerate} />
              Start it again
            </DropdownMenuItem>
            {onRunInFolder && (
              <DropdownMenuItem onClick={onRunInFolder}>
                <Icon icon={Directory} />
                Run in my folder
              </DropdownMenuItem>
            )}
          </>
        )}
        {live && folder !== undefined && (
          <>
            <DropdownMenuSeparator />
            <p className={styles.note}>
              <Icon icon={AskAgent} />
              It follows each change Claude makes. Edit in the session: changes you make in your
              folder stay out of it.
            </p>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface RunInMyFolderProps {
  /** "pnpm dev" */
  command: string;
  /** what went wrong, in a sentence: "It looked for ../shared/config, next to your own folder." */
  why: string;
  /** "~/code/storefront" */
  folder: string;
  onRun?: () => void;
  onAskAgent?: () => void;
  onSeeOutput?: () => void;
}

/**
 * The project does not run in the session's copy, and may in the person's own folder. Over the
 * message box, in a `Fold`. It says what happens to the folder before anything touches it.
 */
export function RunInMyFolder({
  command,
  why,
  folder,
  onRun,
  onAskAgent,
  onSeeOutput,
}: RunInMyFolderProps) {
  return (
    <HeldApproval>
      <HeldApprovalHeader>
        <HeldApprovalTitle>{command} does not run in this session’s copy</HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalReason>
          {why} This project may need to run from {folder}.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onRun}>Run in my folder</Button>
        <Button variant="outline" onClick={onAskAgent}>
          Ask Claude to fix it
        </Button>
        <Button variant="ghost" onClick={onSeeOutput}>
          See output
        </Button>
      </HeldApprovalFooter>
      <HeldApprovalPromise>
        Your folder shows this session’s changes until you stop. Then it goes back to how it was.
      </HeldApprovalPromise>
    </HeldApproval>
  );
}
