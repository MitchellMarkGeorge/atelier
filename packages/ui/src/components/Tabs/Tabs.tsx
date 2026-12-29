import type { ComponentProps } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn, mergeClassName } from "../../lib/cn.ts";
import styles from "./Tabs.module.css";

/** Switches between views of the same subject. */
export function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation={orientation}
      className={mergeClassName(styles.tabs, className)}
      {...props}
    />
  );
}

/**
 * The row of tabs. Arrow keys move between them, and a tab is selected as it takes focus. The
 * selected tab's fill is the list's, and slides to the next one.
 */
export function TabsList({
  className,
  activateOnFocus = true,
  children,
  ...props
}: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      activateOnFocus={activateOnFocus}
      className={mergeClassName(styles.list, className)}
      {...props}
    >
      <TabsPrimitive.Indicator data-slot="tabs-indicator" className={styles.indicator} />
      {children}
    </TabsPrimitive.List>
  );
}

/** One tab: an icon, then its word, then a `TabsCount`. */
export function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={mergeClassName(styles.trigger, className)}
      {...props}
    />
  );
}

export interface TabsCountProps extends ComponentProps<"span"> {
  /**
   * What the count means, for the tab's accessible name: with `label="3 files"` the tab
   * reads "Changes, 3 files", and with `label="2 of 4 done"`, "Plan, 2 of 4 done".
   */
  label: string;
}

/** A tab's count or progress, after its word: "3", "2/4". */
export function TabsCount({ label, className, children, ...props }: TabsCountProps) {
  return (
    <span data-slot="tabs-count" className={cn(styles.count, className)} {...props}>
      <span aria-hidden>{children}</span>
      <span className={styles.countLabel}>, {label}</span>
    </span>
  );
}

export function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={mergeClassName(styles.content, className)}
      {...props}
    />
  );
}
