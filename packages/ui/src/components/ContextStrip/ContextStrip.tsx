import { useId, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, Expand, File } from "../Icon/icons.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { Textarea } from "../Textarea/index.ts";
import styles from "./ContextStrip.module.css";

export interface ContextStripProps {
  /** an `IntegrationChip` for each linked item */
  children?: ReactNode;
  /** what the agent was told, as prose */
  brief?: string;
  /** "Edited by Noor · 09:58" */
  edited?: string;
  /** saves the brief. Left out, the viewer can only read it */
  onBriefChange?: (brief: string) => void;
  /** it changed since the agent last read it: sends the change as a prompt */
  onTellAgent?: () => void;
  onAddContext?: () => void;
  defaultOpen?: boolean;
  className?: string;
}

/**
 * The linked ticket, designs and brief, so everyone can see what the agent was told. A row at
 * the top of the thread that stays while the thread scrolls, and opens to a card with the
 * brief. With nothing linked and no brief there is no strip.
 */
export function ContextStrip({
  children,
  brief,
  edited,
  onBriefChange,
  onTellAgent,
  onAddContext,
  defaultOpen = false,
  className,
}: ContextStripProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [draft, setDraft] = useState<string>();
  const cardId = useId();
  if (brief === undefined && children === undefined) return null;
  const changed = onTellAgent !== undefined;

  return (
    <section data-slot="context-strip" aria-label="Context" className={cn(styles.strip, className)}>
      <div className={styles.row}>
        {children}
        {brief !== undefined && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? cardId : undefined}
            className={styles.brief}
            onClick={() => {
              setOpen(!open);
              setDraft(undefined);
            }}
          >
            <Icon icon={File} size={14} />
            Brief
            {changed && <StatusDot state="waiting" label="changed since Claude read it" />}
            <span className={styles.chevron}>
              <Icon icon={Expand} size={14} />
            </span>
          </button>
        )}
      </div>
      {open && brief !== undefined && (
        <div id={cardId} className={styles.card}>
          <div className={styles.head}>
            <h2 className={styles.title}>Brief</h2>
            {edited !== undefined && <span className={styles.quiet}>{edited}</span>}
            {onBriefChange && draft === undefined && (
              <Button variant="ghost" size="sm" onClick={() => setDraft(brief)}>
                Edit
              </Button>
            )}
          </div>
          {draft === undefined ? (
            <p className={styles.prose}>{brief}</p>
          ) : (
            <form
              className={styles.edit}
              onSubmit={(event) => {
                event.preventDefault();
                if (draft.trim() !== brief) onBriefChange?.(draft.trim());
                setDraft(undefined);
              }}
            >
              <Textarea
                aria-label="Brief"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              <div className={styles.buttons}>
                <Button type="submit" size="sm">
                  Save
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDraft(undefined)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
          {(changed || onAddContext) && draft === undefined && (
            <div className={styles.buttons}>
              {onTellAgent && (
                <>
                  <span className={styles.changed}>Changed since Claude last read it.</span>
                  <Button variant="outline" size="sm" onClick={onTellAgent}>
                    Tell Claude
                  </Button>
                </>
              )}
              {onAddContext && (
                <Button variant="ghost" size="sm" onClick={onAddContext}>
                  <Icon icon={Add} />
                  Add context
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
