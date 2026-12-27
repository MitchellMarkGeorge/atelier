import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { mergeClassName } from "../../lib/cn.ts";
import styles from "./Tooltip.module.css";

/** How long the pointer rests on a trigger before its tooltip opens. Keyboard focus opens it at once. */
export const TOOLTIP_DELAY = 500;

/**
 * Shares the delay between neighbouring tooltips, so moving along a toolbar shows each at once.
 * An app has one at its root.
 */
export function TooltipProvider({
  delay = TOOLTIP_DELAY,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return <TooltipPrimitive.Provider data-slot="tooltip-provider" delay={delay} {...props} />;
}

/**
 * Names an icon button, shows text that was truncated, or expands a state mark into a sentence:
 *
 *     <Tooltip>
 *       <TooltipTrigger render={<Button … />} />
 *       <TooltipContent>Collapse sidebar <Kbd>⌘B</Kbd></TooltipContent>
 *     </Tooltip>
 *
 * It never holds a control or anything a person cannot do without: that is a Popover's job.
 * The trigger carries its own accessible name.
 */
export function Tooltip(props: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

export function TooltipTrigger({
  delay = TOOLTIP_DELAY,
  ...props
}: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" delay={delay} {...props} />;
}

export type TooltipContentProps = TooltipPrimitive.Popup.Props &
  Pick<TooltipPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">;

/** The tooltip itself: an inverted surface with no arrow. */
export function TooltipContent({
  className,
  side = "top",
  sideOffset = 6,
  align = "center",
  alignOffset = 0,
  ...props
}: TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className={styles.positioner}
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={mergeClassName(styles.content, className)}
          {...props}
        />
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}
