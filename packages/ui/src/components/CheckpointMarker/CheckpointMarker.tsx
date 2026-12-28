import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { RollBack } from "../Icon/icons.ts";
import styles from "./CheckpointMarker.module.css";

export interface CheckpointMarkerProps extends Omit<ComponentProps<"div">, "children"> {
  number: number;
  /** when it was saved: "10:06" */
  time?: string;
  /** whose prompt it was saved before, as the sentence reads: "Maya's prompt", "your prompt" */
  before?: string;
  /**
   * `automatic` is saved before every prompt. `named` was saved by a person and sits on its
   * own line across the thread. `target` is one a rollback is proposed or running to.
   */
  variant?: "automatic" | "named" | "target";
  /** a named checkpoint's name, and who saved it */
  name?: string;
  savedBy?: string;
  /** opens the rollback confirmation. Without it there is no action */
  onRollBack?: () => void;
  /** the runner no longer holds it: "Not available" takes the action's place */
  unavailable?: boolean;
}

/** The diamond alone, for a heading that names a checkpoint. It is a decoration beside its number. */
export function CheckpointDiamond() {
  return <span aria-hidden className={styles.diamond} />;
}

/**
 * Marks a point the session can return to. A line directly under the prompt it was saved for:
 * the diamond (the only diamond in the product), the number, and "Roll back". It is a list
 * item to a screen reader, reading "Checkpoint 3, before Maya's prompt, 10:13".
 */
export function CheckpointMarker({
  number,
  time,
  before,
  variant = "automatic",
  name,
  savedBy,
  onRollBack,
  unavailable = false,
  className,
  ...props
}: CheckpointMarkerProps) {
  const label = [`Checkpoint ${number}`, before && `before ${before}`, time]
    .filter(Boolean)
    .join(", ");
  const named = variant === "named";
  let action: ReactNode = null;
  if (unavailable) action = <span>Not available</span>;
  else if (variant === "target") action = <span className={styles.strong}>Rolling back here</span>;
  else if (onRollBack && named) {
    action = (
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Roll back to checkpoint ${number}`}
        onClick={onRollBack}
      >
        <Icon icon={RollBack} />
        Roll back
      </Button>
    );
  } else if (onRollBack) {
    action = (
      <button
        type="button"
        aria-label={`Roll back to checkpoint ${number}`}
        className={styles.action}
        onClick={onRollBack}
      >
        Roll back
      </button>
    );
  }

  return (
    // a list of one: a checkpoint reads as a list item wherever it is put
    <div role="list" className={styles.list}>
      <div
        data-slot="checkpoint-marker"
        data-variant={variant}
        role="listitem"
        aria-label={label}
        className={cn(styles.marker, className)}
        {...props}
      >
        {!named && time !== undefined && <span>{time}</span>}
        <CheckpointDiamond />
        <span className={styles.number}>#{number}</span>
        {named && (
          <>
            <span className={styles.name}>
              “{name}”{savedBy !== undefined && ` · saved by ${savedBy}`}
              {time !== undefined && ` · ${time}`}
            </span>
            <span aria-hidden className={styles.line} />
          </>
        )}
        {action}
      </div>
    </div>
  );
}

export interface RolledBackProps extends Omit<ComponentProps<"div">, "aria-label"> {
  /** who rolled back and when: "Rolled back by Sam · 10:21" */
  label: string;
  onUndo?: () => void;
}

/**
 * After a rollback, what came between the checkpoint and the rollback stays in place inside
 * this hatched band. It is a group named "Rolled back steps", so the state is not carried by
 * the strike-through alone.
 */
export function RolledBack({ label, onUndo, className, children, ...props }: RolledBackProps) {
  return (
    <div
      data-slot="rolled-back"
      role="group"
      aria-label="Rolled back steps"
      className={cn(styles.band, className)}
      {...props}
    >
      <span className={styles.bandLabel}>
        <Icon icon={RollBack} size={14} />
        {label}
        {onUndo && (
          <>
            {" · "}
            <button type="button" className={styles.undo} onClick={onUndo}>
              Undo rollback
            </button>
          </>
        )}
      </span>
      {children}
    </div>
  );
}
