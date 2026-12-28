import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./MentionMenu.module.css";

export interface MentionMenuItem {
  id: string;
  /** "Jonas Weber", "/plan" */
  label: string;
  /** quiet, after or under the label: "Not in this session", "Plan before editing" */
  note?: string;
  /** the kind's mark: a person's circle, an agent's square, a file's icon */
  mark?: ReactNode;
  /** at the right of the highlighted row: what choosing it does. "Invite" */
  hint?: string;
  /** the name the chip shows after its `@`. Without it, choosing the row runs it: a command */
  mention?: string;
  /** leaves what is typed, for a row that only says what to type next */
  keepsText?: boolean;
}

export interface MentionMenuGroup {
  id: string;
  /** "Your agents", "In this session", "People you have worked with", "Files" */
  label?: string;
  items: readonly MentionMenuItem[];
}

/** The rows in the order the arrows move through them. */
export function menuItems(groups: readonly MentionMenuGroup[]): readonly MentionMenuItem[] {
  return groups.flatMap((group) => group.items);
}

export interface MentionMenuProps {
  /** the list's id, for the field that controls it */
  id: string;
  /** "Mention", "Commands" */
  label: string;
  groups: readonly MentionMenuGroup[];
  /** the highlighted row's id */
  active: string | undefined;
  onActiveChange?: (id: string) => void;
  onPick?: (item: MentionMenuItem) => void;
  /** `two` puts the note under the label, for people and agents. `one` puts it after, for commands */
  lines?: "one" | "two";
}

/** The id of a row, for the field's `aria-activedescendant`. */
export function menuItemId(menuId: string, itemId: string): string {
  return `${menuId}-${itemId}`;
}

/**
 * The list above the composer while someone types `@` or `/`. Focus stays in the composer, which
 * moves the highlight and picks: `PromptComposer` does this with its `menus`. A group with
 * nothing in it is left out.
 */
export function MentionMenu({
  id,
  label,
  groups,
  active,
  onActiveChange,
  onPick,
  lines = "two",
}: MentionMenuProps) {
  const headingId = useId();
  const highlighted = useRef<HTMLDivElement>(null);
  useEffect(() => {
    highlighted.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <div
      id={id}
      role="listbox"
      aria-label={label}
      data-slot="mention-menu"
      data-lines={lines}
      className={styles.menu}
    >
      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <div
            key={group.id}
            role="group"
            className={styles.group}
            {...(group.label === undefined
              ? { "aria-label": label }
              : { "aria-labelledby": `${headingId}-${group.id}` })}
          >
            {group.label !== undefined && (
              <div id={`${headingId}-${group.id}`} className={styles.heading}>
                {group.label}
              </div>
            )}
            {group.items.map((item) => (
              // the composer has focus and the keys; the pointer is the other way in
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
              <div
                key={item.id}
                id={menuItemId(id, item.id)}
                ref={item.id === active ? highlighted : undefined}
                role="option"
                aria-selected={item.id === active}
                className={styles.item}
                onMouseMove={() => {
                  if (item.id !== active) onActiveChange?.(item.id);
                }}
                // a press must not take focus from the composer
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick?.(item)}
              >
                {item.mark !== undefined && <span className={styles.mark}>{item.mark}</span>}
                <span className={styles.words}>
                  <span className={styles.label}>{item.label}</span>
                  {item.note !== undefined && <span className={styles.note}>{item.note}</span>}
                </span>
                {item.hint !== undefined && item.id === active && (
                  <span className={styles.hint}>{item.hint}</span>
                )}
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
