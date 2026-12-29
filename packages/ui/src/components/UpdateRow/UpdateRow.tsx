import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { CodeSnippet } from "../CodeBlock/index.ts";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "../Popover/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./UpdateRow.module.css";

export interface UpdateSession {
  id: string;
  title: string;
  /** `working` is in a turn, which the update waits for. `waiting` has asked the person something */
  state: "working" | "waiting";
  /** "1m 12s", "asks to run a command" */
  detail: string;
}

export type UpdateState =
  /** it is downloaded. `sessions`: what is going on now */
  | {
      kind: "ready";
      version: string;
      current: string;
      changes: readonly string[];
      sessions?: readonly UpdateSession[];
    }
  /** the person chose to wait for the turns that are running */
  | { kind: "after-turns"; turns: number }
  /** `why`: what stands in the way, and what would help. `fix`: the button that does it */
  | { kind: "not-installed"; version: string; why: string; fix?: string }
  /** the new version did not start, and the old one is back */
  | { kind: "went-back"; version: string; current: string }
  /** a package manager installed this copy, so it updates it. `command`: what to run */
  | { kind: "package-manager"; version: string; manager: string; command: string }
  /** in a browser: a reload is all it takes */
  | { kind: "web" };

export interface UpdateRowProps {
  update: UpdateState;
  /** now, or in the browser a reload */
  onRestart?: () => void;
  onUpdateAfterTurns?: () => void;
  onCancel?: () => void;
  /** the button of `not-installed`, or trying the version that went back again */
  onFix?: () => void;
  onSeeReport?: () => void;
  onSeeChanges?: () => void;
}

/**
 * One row over the account in the sidebar, only while there is something to say about an
 * update. It never opens by itself and never restarts by itself: a turn that is running is
 * waited for, unless the person says otherwise.
 */
export function UpdateRow({
  update,
  onRestart,
  onUpdateAfterTurns,
  onCancel,
  onFix,
  onSeeReport,
  onSeeChanges,
}: UpdateRowProps) {
  if (update.kind === "web") {
    return (
      <Row words="A newer Atelier is ready">
        <Button variant="secondary" size="sm" onClick={onRestart}>
          Reload
        </Button>
      </Row>
    );
  }
  if (update.kind === "after-turns") {
    return (
      <Row
        words={
          update.turns === 1 ? "Updates after this turn" : `Updates after ${update.turns} turns`
        }
      >
        <Button variant="secondary" size="sm" aria-label="Cancel the update" onClick={onCancel}>
          Cancel
        </Button>
      </Row>
    );
  }
  if (update.kind === "ready") {
    const { sessions = [] } = update;
    const working = sessions.filter((session) => session.state === "working").length;
    const asking = sessions.length - working;
    return (
      <Row words={`Atelier ${update.version} is ready`}>
        <Details
          label="Update"
          title={`Atelier ${update.version}`}
          about={`You have ${update.current}`}
        >
          <ul className={styles.changes}>
            {update.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
          {onSeeChanges && (
            <Button variant="link" size="sm" className={cn(styles.all)} onClick={onSeeChanges}>
              All changes
            </Button>
          )}
          {sessions.length > 0 && (
            <ul aria-label="Going on now" className={styles.sessions}>
              {sessions.map((session) => (
                <li key={session.id}>
                  <StatusDot state={session.state} />
                  <span className={styles.session}>{session.title}</span>
                  <span className={styles.quiet}>{session.detail}</span>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.quiet}>
            {working === 0
              ? "Nothing is running. Your sessions and drafts come back as they are."
              : `The update waits for ${working === 1 ? "the turn" : working === 2 ? "both turns" : `all ${working} turns`} to end.`}
            {asking > 0 && " A question that waits for you is asked again after the restart."}
          </p>
          <div className={styles.buttons}>
            {working === 0 ? (
              <Button size="sm" onClick={onRestart}>
                Restart and update
              </Button>
            ) : (
              <>
                <Button size="sm" onClick={onUpdateAfterTurns}>
                  Update when {working === 1 ? "it ends" : working === 2 ? "both end" : "all end"}
                </Button>
                <Button size="sm" variant="ghost" onClick={onRestart}>
                  Restart now
                </Button>
              </>
            )}
          </div>
        </Details>
      </Row>
    );
  }
  if (update.kind === "not-installed") {
    const title = `Atelier ${update.version} was not installed`;
    return (
      <Row words={title}>
        <Details label="See why" title={title} about={update.why}>
          {update.fix !== undefined && (
            <div className={styles.buttons}>
              <Button size="sm" onClick={onFix}>
                {update.fix}
              </Button>
            </div>
          )}
        </Details>
      </Row>
    );
  }
  if (update.kind === "went-back") {
    const title = `Atelier went back to ${update.current}`;
    return (
      <Row words={title}>
        <Details
          label="See why"
          title={title}
          about={`${update.version} did not start on this computer. Your sessions are as you left them, and Atelier will wait for the next version.`}
        >
          <div className={styles.buttons}>
            <Button size="sm" variant="outline" onClick={onSeeReport}>
              See the report
            </Button>
            <Button size="sm" variant="ghost" onClick={onFix}>
              Try {update.version} again
            </Button>
          </div>
        </Details>
      </Row>
    );
  }
  return (
    <Row words={`Atelier ${update.version} is out`}>
      <Details
        label="Update"
        title={`Atelier ${update.version} is out`}
        about={`This copy was installed with ${update.manager}, so ${update.manager} updates it. Your sessions stay as they are.`}
      >
        <CodeSnippet code={update.command} language="sh" label="Update command" />
        <p className={styles.quiet}>Then restart Atelier.</p>
      </Details>
    </Row>
  );
}

function Row({ words, children }: { words: string; children: ReactNode }) {
  return (
    <div role="status" data-slot="update-row" className={styles.row}>
      <span className={styles.words}>{words}</span>
      {children}
    </div>
  );
}

function Details({
  label,
  title,
  about,
  children,
}: {
  label: string;
  title: string;
  about: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="secondary" size="sm" />}>{label}</PopoverTrigger>
      <PopoverContent side="top" align="end" className={cn(styles.card)}>
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
          <PopoverDescription>{about}</PopoverDescription>
        </PopoverHeader>
        {children}
      </PopoverContent>
    </Popover>
  );
}
