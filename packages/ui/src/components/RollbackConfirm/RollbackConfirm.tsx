import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Alert, AlertDescription, AlertTitle } from "../Alert/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Checkbox } from "../Checkbox/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../Dialog/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Check,
  Failed,
  Files,
  Problem,
  PullRequest,
  RollBack,
  Thinking,
  type IconComponent,
} from "../Icon/icons.ts";
import { ToggleGroup, ToggleGroupItem } from "../ToggleGroup/index.ts";
import styles from "./RollbackConfirm.module.css";

/** `files` is code, `memory` is what the agent knows, `pullRequest` one it changed, `kept` what stays. */
export type RollbackLineKind = "files" | "memory" | "pullRequest" | "kept";

export interface RollbackLine {
  kind: RollbackLineKind;
  /** "2 files return to 10:13: EmptyCart.tsx and buttons.css, 54 lines added and 33 removed." */
  text: ReactNode;
}

const LINE: Record<RollbackLineKind, IconComponent> = {
  files: Files,
  memory: Thinking,
  pullRequest: PullRequest,
  kept: Check,
};

/** What one choice does. */
export interface RollbackEffect {
  /** one sentence: "This takes back the longer wait between tries, from 10:20." */
  description: string;
  goesBack: readonly RollbackLine[];
  stays: readonly RollbackLine[];
}

export interface RollbackChoice {
  /** only what the agent remembers goes back. The code does not change */
  chatOnly: boolean;
  /** the separate changes to roll back as well */
  also: string[];
}

export interface RollbackConfirmProps {
  open: boolean;
  /** "#3" */
  checkpoint: string;
  /** takes a rollback back: the same layout, in reverse */
  undo?: boolean;
  /** code and chat. Left out where there is no git to take the code back with */
  both?: RollbackEffect;
  chat: RollbackEffect;
  /** the agent cannot rewind its memory, so Chat only cannot be chosen: why */
  chatOnlyUnavailable?: string;
  /** changes made since that stand on their own. Each has a checkbox, not ticked */
  separate?: readonly { id: string; label: string }[];
  /** what left the computer after the checkpoint, and is not undone: pushes, messages, databases */
  notUndone?: readonly string[];
  /** who proposed it, and when */
  proposer?: { name: string; presence?: AvatarProps["presence"]; time: string };
  /** the proposer is looking: whose answer they wait for. They can only withdraw it */
  waitingFor?: string;
  onWithdraw?: () => void;
  /** it is being done, and the dialog stays */
  applying?: boolean;
  /** it failed, and nothing changed: the runner's own words */
  error?: string;
  onConfirm?: (choice: RollbackChoice) => void;
  /** closes it, and the agent goes on */
  onKeep?: () => void;
}

function Lines({ heading, lines }: { heading: string; lines: readonly RollbackLine[] }) {
  const id = useId();
  return lines.length === 0 ? null : (
    <div className={styles.part}>
      <span id={id} className={styles.heading}>
        {heading}
      </span>
      <ul aria-labelledby={id} className={styles.lines}>
        {lines.map((line, index) => (
          // the lines are fixed while the dialog is open, and two may read the same
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index} className={styles.line}>
            <Icon icon={LINE[line.kind]} />
            <span>{line.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Confirms a rollback, and says plainly what comes back, what the agent forgets, and what
 * cannot be undone. It always opens on Code and chat. Focus starts on Keep everything, the
 * safe choice, and Esc does the same. The other button repeats the action and its target.
 */
export function RollbackConfirm({
  open,
  checkpoint,
  undo = false,
  both,
  chat,
  chatOnlyUnavailable,
  separate = [],
  notUndone = [],
  proposer,
  waitingFor,
  onWithdraw,
  applying = false,
  error,
  onConfirm,
  onKeep,
}: RollbackConfirmProps) {
  const [chosen, setChosen] = useState<"both" | "chat">("both");
  const [also, setAlso] = useState<readonly string[]>([]);
  const reasonId = useId();
  const safe = useRef<HTMLButtonElement>(null);
  const chatOnly = both === undefined || chosen === "chat";
  const effect = chatOnly ? chat : both;
  const waiting = waitingFor !== undefined;

  const action = undo
    ? "Undo the rollback"
    : chatOnly
      ? "Roll back the chat"
      : `Roll back to ${checkpoint}`;
  return (
    <AlertDialog open={open}>
      <AlertDialogContent
        className={cn(styles.content)}
        initialFocus={safe}
        onKeyDown={(event) => {
          // this one can be left with Esc, since leaving it is the safe choice
          if (event.key === "Escape" && !applying) onKeep?.();
        }}
      >
        <AlertDialogHeader>
          {proposer && (
            <p className={styles.proposer}>
              <Avatar
                name={proposer.name}
                size="sm"
                decorative
                {...(proposer.presence === undefined ? {} : { presence: proposer.presence })}
              />
              {waiting ? "You" : proposer.name.split(" ")[0]} proposed this · {proposer.time}
            </p>
          )}
          <AlertDialogTitle>
            {undo ? `Undo the rollback to ${checkpoint}?` : `Roll back to ${checkpoint}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>{effect.description}</AlertDialogDescription>
        </AlertDialogHeader>

        {both && !undo && !waiting && (
          <div className={styles.part}>
            <ToggleGroup
              aria-label="What to roll back"
              value={chosen}
              disabled={applying}
              className={cn(styles.toggle)}
              onValueChange={(next) => {
                if (next === "both" || next === "chat") setChosen(next);
              }}
            >
              <ToggleGroupItem value="both">Code and chat</ToggleGroupItem>
              <ToggleGroupItem
                value="chat"
                disabled={chatOnlyUnavailable !== undefined}
                {...(chatOnlyUnavailable === undefined ? {} : { "aria-describedby": reasonId })}
              >
                Chat only
              </ToggleGroupItem>
            </ToggleGroup>
            {chatOnlyUnavailable !== undefined && (
              <span id={reasonId} className={styles.quiet}>
                {chatOnlyUnavailable}
              </span>
            )}
          </div>
        )}

        <Lines heading={undo ? "What comes back" : "What goes back"} lines={effect.goesBack} />
        <Lines heading="What stays" lines={effect.stays} />

        {!chatOnly && separate.length > 0 && !waiting && (
          <div role="group" aria-label="Separate changes" className={styles.part}>
            {separate.map((change) => (
              <label key={change.id} className={styles.also}>
                <Checkbox
                  checked={also.includes(change.id)}
                  disabled={applying}
                  onCheckedChange={(checked) =>
                    setAlso(
                      checked ? [...also, change.id] : also.filter((item) => item !== change.id),
                    )
                  }
                />
                {change.label}
              </label>
            ))}
          </div>
        )}

        {!chatOnly && notUndone.length > 0 && (
          <Alert variant="warning">
            <Icon icon={Problem} />
            <AlertTitle>Not undone</AlertTitle>
            <AlertDescription>
              <ul className={styles.outside}>
                {notUndone.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {error !== undefined && (
          <Alert variant="destructive" role="alert">
            <Icon icon={Failed} />
            <AlertTitle>Nothing was rolled back</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          {waiting ? (
            <>
              <span role="status" className={cn(styles.quiet, styles.waiting)}>
                Waiting for {waitingFor} to confirm
              </span>
              <AlertDialogCancel ref={safe} onClick={onKeep}>
                Close
              </AlertDialogCancel>
              <AlertDialogAction variant="ghost" onClick={onWithdraw}>
                Withdraw proposal
              </AlertDialogAction>
            </>
          ) : (
            <>
              <AlertDialogCancel ref={safe} disabled={applying} onClick={onKeep}>
                {undo ? "Leave it rolled back" : "Keep everything"}
              </AlertDialogCancel>
              <AlertDialogAction
                busy={applying}
                onClick={() => onConfirm?.({ chatOnly, also: chatOnly ? [] : [...also] })}
              >
                {!applying && <Icon icon={RollBack} />}
                {applying ? "Rolling back" : error === undefined ? action : "Try again"}
              </AlertDialogAction>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface RollbackImpossibleProps {
  open: boolean;
  /** "acme/storefront cannot go back to #2, so acme/payments-api was left as it is too." */
  description: string;
  /** why it cannot go back */
  reason: ReactNode;
  /** the nearest checkpoint that works in all of them, and what it returns to */
  nearest?: { checkpoint: string; about: ReactNode };
  onRollBack?: () => void;
  onKeep?: () => void;
}

/**
 * With several repositories one checkpoint covers all of them, and a rollback returns all or
 * none. When one cannot go back nothing changes, and this says which, why, and what would work.
 */
export function RollbackImpossible({
  open,
  description,
  reason,
  nearest,
  onRollBack,
  onKeep,
}: RollbackImpossibleProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent className={cn(styles.content)}>
        <AlertDialogHeader>
          <AlertDialogTitle>Nothing was rolled back</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <ul className={styles.lines}>
          <li className={cn(styles.line, styles.cannot)}>
            <Icon icon={Failed} />
            <span>{reason}</span>
          </li>
          {nearest && (
            <li className={styles.line}>
              <Icon icon={Check} />
              <span>{nearest.about}</span>
            </li>
          )}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onKeep}>Keep everything</AlertDialogCancel>
          {nearest && (
            <AlertDialogAction onClick={onRollBack}>
              <Icon icon={RollBack} />
              Roll back to {nearest.checkpoint}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
