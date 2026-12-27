import type { ReactElement, ReactNode } from "react";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { Kbd } from "../Kbd/index.ts";
import styles from "./Tooltip.module.css";

/** How long the pointer rests on a trigger before its tooltip opens. Keyboard focus opens it at once. */
export const TOOLTIP_DELAY = 500;

/**
 * Shares the delay between neighbouring tooltips, so moving along a toolbar shows each at once.
 * An app has one at its root.
 */
export function TooltipProvider({ delay = TOOLTIP_DELAY, ...props }: BaseTooltip.Provider.Props) {
  return <BaseTooltip.Provider delay={delay} {...props} />;
}

export interface TooltipProps extends Omit<BaseTooltip.Root.Props, "children"> {
  /** what it says: an icon button's name, a truncated text in full, or a state mark as a sentence */
  content: ReactNode;
  /** the element it describes, which becomes the trigger. It carries its own accessible name */
  children: ReactElement;
  /** the action's keys, after the words. Written as on the Mac */
  keys?: string;
  side?: BaseTooltip.Positioner.Props["side"];
  align?: BaseTooltip.Positioner.Props["align"];
}

/**
 * Names an icon button, shows text that was truncated, or expands a state mark into a sentence.
 * It never holds a control or anything a person cannot do without: that is a Popover's job.
 */
export function Tooltip({
  content,
  keys,
  children,
  side = "top",
  align = "center",
  ...props
}: TooltipProps) {
  return (
    <BaseTooltip.Root {...props}>
      <BaseTooltip.Trigger delay={TOOLTIP_DELAY} render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          side={side}
          align={align}
          sideOffset={6}
          className={styles.positioner}
        >
          <BaseTooltip.Popup data-slot="tooltip" className={styles.popup}>
            {content}
            {keys !== undefined && <Kbd className={styles.keys}>{keys}</Kbd>}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
