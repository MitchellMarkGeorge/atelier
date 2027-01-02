import { useId, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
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
  Branch,
  Changes,
  Comments,
  Directory,
  Link,
  Merged,
  OnlyYou,
  Reveal,
  RollBack,
  Soon,
  TrustRun,
  type IconComponent,
} from "../Icon/icons.ts";
import styles from "./AfterMerge.module.css";

function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Card role="group" aria-labelledby={id} data-slot="after-merge" className={cn(styles.card)}>
      <div className={styles.head}>
        <h2 id={id} className={styles.title}>
          {title}
        </h2>
        {aside !== undefined && <span className={styles.quiet}>{aside}</span>}
      </div>
      {children}
    </Card>
  );
}

function Group({ heading, children }: { heading: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className={styles.group}>
      <h3 id={id} className={styles.quiet}>
        {heading}
      </h3>
      <ul aria-labelledby={id} className={styles.items}>
        {children}
      </ul>
    </div>
  );
}

function Item({
  icon,
  label,
  about,
  action,
}: {
  icon: IconComponent;
  label: string;
  about?: string;
  action?: ReactNode;
}) {
  return (
    <li className={styles.item}>
      <Icon icon={icon} />
      <span className={styles.words}>
        <span>{label}</span>
        {about !== undefined && <span className={styles.quiet}>{about}</span>}
      </span>
      {action}
    </li>
  );
}

/** A quiet line under the card. */
function Under({ icon, children }: { icon: IconComponent; children: ReactNode }) {
  return (
    <p className={styles.under}>
      <Icon icon={icon} />
      {children}
    </p>
  );
}

export interface TidiedUpProps {
  /** "1.2 GB" */
  freed?: string;
  /** what was still running, and was stopped: "pnpm dev" */
  stopped?: readonly string[];
  /** how many there were */
  checkpoints: number;
  /** where the work is now */
  into: string;
  /** the session's branch on this computer. Left out once it is deleted */
  branch?: string;
  onDeleteBranch?: () => void;
  /** when it leaves the sidebar: "tomorrow" */
  leaves?: string;
}

/**
 * After a merge, for the owner: what was cleared away by itself, and what is still here. The
 * person's own checkout is never touched, and nothing goes that is not on GitHub.
 */
export function TidiedUp({
  freed,
  stopped = [],
  checkpoints,
  into,
  branch,
  onDeleteBranch,
  leaves,
}: TidiedUpProps) {
  return (
    <div className={styles.stack}>
      <Panel title="Tidied up" {...(freed === undefined ? {} : { aside: `${freed} freed` })}>
        <Group heading="Cleared away">
          <Item
            icon={Directory}
            label="This session’s copy of the project"
            about="Your own checkout was never touched"
          />
          {stopped.map((command) => (
            <Item key={command} icon={TrustRun} label={`${command}, which was still running`} />
          ))}
          {checkpoints > 0 && (
            <Item
              icon={RollBack}
              label={`${checkpoints} ${checkpoints === 1 ? "checkpoint" : "checkpoints"}`}
              about={`The work is on ${into} now, so there is nothing left to roll back`}
            />
          )}
        </Group>
        <Group heading="Still here">
          <Item
            icon={Comments}
            label="The conversation, the changes and the worklog"
            about="Until you delete the session"
          />
          {branch !== undefined && (
            <Item
              icon={Branch}
              label={`The branch ${branch}`}
              about="On this computer. GitHub follows its own setting"
              action={
                onDeleteBranch && (
                  <Button variant="ghost" size="sm" onClick={onDeleteBranch}>
                    Delete branch
                  </Button>
                )
              }
            />
          )}
        </Group>
      </Panel>
      {leaves !== undefined && (
        <Under icon={Soon}>It leaves the sidebar {leaves}. Search still finds it.</Under>
      )}
    </div>
  );
}

export interface WhatStaysProps {
  /** the session's owner: "Sam" */
  owner: string;
}

/** After a merge, for everyone but the owner: what they can still do in the session. */
export function WhatStays({ owner }: WhatStaysProps) {
  return (
    <div className={styles.stack}>
      <Panel title="What stays" aside="For everyone in it">
        <Group heading="You can still">
          <Item
            icon={Reveal}
            label="Read all of it"
            about="The prompts, the reasons, the changes and the comments"
          />
          <Item
            icon={Comments}
            label="Talk to the people here"
            about="The agent has stopped; its copy of the project is gone"
          />
        </Group>
      </Panel>
      <Under icon={OnlyYou}>
        It stays readable until {owner} makes it private or deletes the shared copy.
      </Under>
    </div>
  );
}

export interface UnmergedFile {
  /** "src/payments/retry.ts" */
  path: string;
  /** where the change is from: "from turn 5", "written by you" */
  from: string;
  added: number;
  removed: number;
}

export interface NotInMergeProps {
  files: readonly UnmergedFile[];
  /** goes to the file in Changes */
  onOpen?: (path: string) => void;
}

/** What was changed after the last push, so the merge does not have it. */
export function NotInMerge({ files, onOpen }: NotInMergeProps) {
  const added = files.reduce((sum, file) => sum + file.added, 0);
  const removed = files.reduce((sum, file) => sum + file.removed, 0);
  return (
    <Panel
      title="Not in the merge"
      aside={
        <>
          {files.length} {files.length === 1 ? "file" : "files"}{" "}
          <Counts added={added} removed={removed} />
        </>
      }
    >
      <ul className={styles.files} aria-label="Files that are not in the merge">
        {files.map((file) => {
          const slash = file.path.lastIndexOf("/");
          const row = (
            <>
              <Icon icon={Changes} />
              <span className={styles.name}>{file.path.slice(slash + 1)}</span>
              <span className={styles.folder}>{slash > 0 && file.path.slice(0, slash)}</span>
              <span className={styles.quiet}>
                {file.from} <Counts added={file.added} removed={file.removed} />
              </span>
            </>
          );
          return (
            <li key={file.path}>
              {onOpen ? (
                <button type="button" className={styles.file} onClick={() => onOpen(file.path)}>
                  {row}
                </button>
              ) : (
                <div className={styles.file}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Counts({ added, removed }: { added: number; removed: number }) {
  return (
    <span className={styles.counts}>
      <span className={styles.added}>+{added}</span>{" "}
      <span className={styles.removed}>−{removed}</span>
    </span>
  );
}

export interface LeftOverProps {
  /** "#482" */
  number: string;
  /** how many files are not in the merge */
  files: number;
  /** what the new session would start from: "main" */
  into: string;
  onMove?: () => void;
  onLeave?: () => void;
  onThrowAway?: () => void;
}

/**
 * Asks what to do with work the merge does not have, over the message box, in a `Fold`. Nothing
 * is cleared away until it is answered.
 */
export function LeftOver({ number, files, into, onMove, onLeave, onThrowAway }: LeftOverProps) {
  const one = files === 1;
  return (
    <HeldApproval>
      <HeldApprovalHeader>
        <HeldApprovalTitle>
          {number} was merged without {one ? "one" : files} of your files
        </HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalReason>
          {one ? "It was" : "They were"} changed after your last push. Clean-up waits until you
          choose.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onMove}>Move {one ? "it" : "them"} to a new session</Button>
        <Button variant="outline" onClick={onLeave}>
          Leave {one ? "it" : "them"} here
        </Button>
        <Button variant="ghost" onClick={onThrowAway}>
          Throw {one ? "it" : "them"} away
        </Button>
      </HeldApprovalFooter>
      <HeldApprovalPromise>
        A new session starts from today’s {into} with {one ? "this change" : "these changes"}{" "}
        already in it.
      </HeldApprovalPromise>
    </HeldApproval>
  );
}

export interface WasItMergedProps {
  number: string;
  into: string;
  onTidy?: () => void;
  onLook?: () => void;
  onNo?: () => void;
}

/** Without GitHub's command-line tool a squashed merge cannot be told from a deleted branch. */
export function WasItMerged({ number, into, onTidy, onLook, onNo }: WasItMergedProps) {
  return (
    <HeldApproval>
      <HeldApprovalHeader>
        <HeldApprovalTitle>Was {number} merged?</HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalReason>
          Its branch is gone from GitHub, but your commits are not on {into}. That is how it looks
          when they were squashed into one.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onTidy}>Yes, tidy up</Button>
        <Button variant="outline" onClick={onLook}>
          <Icon icon={Link} />
          Look on GitHub
        </Button>
        <Button variant="ghost" onClick={onNo}>
          No
        </Button>
      </HeldApprovalFooter>
    </HeldApproval>
  );
}

export interface FollowsProps {
  /** the finished session's title */
  session: string;
  /** "#482" */
  number: string;
  onOpen?: () => void;
}

/** The first line of a follow-up: which finished session it knows about. */
export function Follows({ session, number, onOpen }: FollowsProps) {
  return (
    <div role="note" data-slot="follows" className={styles.follows}>
      <Icon icon={Merged} />
      <span className={styles.words}>
        Follows {session}, merged as {number}
      </span>
      {onOpen && (
        <Button variant="ghost" size="sm" aria-label={`Open it, ${session}`} onClick={onOpen}>
          Open it
        </Button>
      )}
    </div>
  );
}
