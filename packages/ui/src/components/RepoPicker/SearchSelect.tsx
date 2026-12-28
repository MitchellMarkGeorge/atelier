import { useState } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Choose } from "../Icon/icons.ts";
import { Popover, PopoverContent, PopoverTrigger } from "../Popover/index.ts";
import { PickerMenu } from "./PickerMenu.tsx";
import styles from "./SearchSelect.module.css";

export interface SearchSelectProps {
  /** what is chosen here: "Model", or "Starts from, acme/storefront" */
  label: string;
  options: readonly string[];
  value: string;
  onValueChange?: (value: string) => void;
  /** shown while nothing is chosen */
  placeholder?: string;
  /** the search field's name */
  search: string;
  /** what the list says when nothing matches */
  empty: string;
  disabled?: boolean;
}

/** A select whose list is searched, for a list that can be long: branches, a service's models. */
export function SearchSelect({
  label,
  options,
  value,
  onValueChange,
  placeholder = "Choose",
  search,
  empty,
  disabled = false,
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const shown = value === "" ? placeholder : value;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            disabled={disabled || options.length === 0}
            aria-label={`${label}: ${shown}`}
            className={cn(styles.trigger)}
          />
        }
      >
        <span className={styles.value}>{shown}</span>
        <Icon icon={Choose} size={14} />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className={cn(styles.popover)}>
        <PickerMenu
          search={search}
          empty={empty}
          groups={[
            {
              value: label,
              items: options.map((option) => ({
                id: option,
                label: option,
                chosen: option === value,
                onChoose: () => {
                  onValueChange?.(option);
                  setOpen(false);
                },
              })),
            },
          ]}
        />
      </PopoverContent>
    </Popover>
  );
}
