import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import {
  Command,
  CommandCollection,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "../Command/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Expand, type IconComponent } from "../Icon/icons.ts";
import { Popover, PopoverContent, PopoverTrigger } from "../Popover/index.ts";
import styles from "./RepoPicker.module.css";

export interface PickerRow {
  id: string;
  label: string;
  icon?: IconComponent;
  /** a second line: a path, or what choosing it means */
  description?: string;
  /** at the right: "2h", "Clone" */
  end?: string;
  /** its shortcut, as on the Mac */
  keys?: string;
  /** a share of the work done, from 0 to 100, for a row that is cloning */
  progress?: number;
  chosen?: boolean;
  disabled?: boolean;
  /** stays in the list whatever is typed: "Add project…" */
  always?: boolean;
  onChoose: () => void;
}

// a type, not an interface: Base UI's group shape has an index signature
export type PickerGroup = { value: string; heading?: string; items: PickerRow[] };

export interface PickerMenuProps {
  groups: readonly PickerGroup[];
  /** the search field's name, and what it says while empty */
  search: string;
  /** what the list says when nothing matches */
  empty: string;
  /** something true of the whole list, above it: "Looking in ~/code/shop" */
  notice?: ReactNode;
  onSearchChange?: (text: string) => void;
}

/** Rows to choose from, in groups, under a field that filters them. */
export function PickerMenu({ groups, search, empty, notice, onSearchChange }: PickerMenuProps) {
  const input = useRef<HTMLInputElement>(null);
  // when one list takes another's place, the field that had focus is gone: this one takes it
  useEffect(() => input.current?.focus(), []);
  return (
    <Command<PickerRow>
      items={groups.filter((group) => group.items.length > 0)}
      itemToStringValue={(row) => row.label}
      filter={(row, query) => {
        const wanted = query.trim().toLowerCase();
        return (
          row.always === true ||
          `${row.label} ${row.description ?? ""}`.toLowerCase().includes(wanted)
        );
      }}
      {...(onSearchChange ? { onValueChange: onSearchChange } : {})}
      className={cn(styles.command)}
    >
      <CommandInput ref={input} aria-label={search} placeholder={search} />
      {notice !== undefined && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}
      <CommandEmpty>{empty}</CommandEmpty>
      <CommandList>
        {(group: PickerGroup) => (
          <CommandGroup
            key={group.value}
            items={group.items}
            {...(group.heading === undefined
              ? { "aria-label": group.value, className: cn(styles.apart) }
              : { heading: group.heading })}
          >
            <CommandCollection>
              {(row: PickerRow) => (
                <CommandItem
                  key={row.id}
                  value={row}
                  disabled={row.disabled === true}
                  onClick={row.onChoose}
                  className={cn(styles.row)}
                >
                  {row.icon && <Icon icon={row.icon} />}
                  <span className={styles.text}>
                    <span className={styles.name}>{row.label}</span>
                    {row.description !== undefined && (
                      <span className={styles.description}>{row.description}</span>
                    )}
                    {row.progress !== undefined && (
                      <span aria-hidden className={styles.progress}>
                        <span style={{ width: `${row.progress}%` }} />
                      </span>
                    )}
                  </span>
                  {row.end !== undefined && <span className={styles.end}>{row.end}</span>}
                  {row.keys !== undefined && <CommandShortcut>{row.keys}</CommandShortcut>}
                  {row.chosen === true && (
                    <>
                      <span className={styles.srOnly}>, chosen</span>
                      <Icon icon={Check} />
                    </>
                  )}
                </CommandItem>
              )}
            </CommandCollection>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}

export interface PickerPillProps {
  icon: IconComponent;
  /** what the icon means, for the pill's name: "Starts from" */
  meaning: string;
  /** what is chosen, as it is written on the pill */
  value: string;
  /** what opens. It is given a way to close itself */
  children: (close: () => void) => ReactNode;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** One inline picker: a pill with an icon, what is chosen and a chevron, and what it opens. */
export function PickerPill({
  icon,
  meaning,
  value,
  children,
  onOpenChange,
  className,
}: PickerPillProps) {
  const [open, setInner] = useState(false);
  const setOpen = (next: boolean) => {
    setInner(next);
    onOpenChange?.(next);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        data-slot="picker-pill"
        aria-label={`${meaning}: ${value}`}
        className={cn(styles.pill, className)}
      >
        <Icon icon={icon} size={14} />
        <span className={styles.value}>{value}</span>
        <Icon icon={Expand} size={14} />
      </PopoverTrigger>
      <PopoverContent aria-label={meaning} className={cn(styles.popover)}>
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}
