import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { TabsList } from "../Tabs/index.ts";

/** What the empty part of the strip keeps, so there is always a place to move the window by. */
const SPACER = 16;

export interface FittingTabsProps {
  label: string;
  /** the tabs' ids, in order */
  ids: readonly string[];
  /** it always keeps its word */
  selected: string | undefined;
  /** draws a tab. Its word is in a `[data-word]`, which `short` hides */
  children: (id: string, short: boolean) => ReactNode;
}

/**
 * The tabs of a strip, which never scroll. When they do not all fit they lose their word from
 * the right, and keep their icon and count. They get it back as soon as there is room.
 */
export function FittingTabs({ label, ids, selected, children }: FittingTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  /** how wide each word is, from when it was last seen */
  const widths = useRef(new Map<string, number>());
  const [short, setShort] = useState(0);
  const [, setSize] = useState(0);
  const losing = ids.filter((id) => id !== selected).toReversed();
  const without = losing.slice(0, short);

  useLayoutEffect(() => {
    const strip = list.current?.parentElement;
    if (!strip) return undefined;
    const observer = new ResizeObserver(() => setSize(strip.clientWidth));
    observer.observe(strip);
    return () => observer.disconnect();
  }, []);

  // one word at a time, before anything is painted, until they fit
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    for (const tab of element.querySelectorAll<HTMLElement>("[data-tab]")) {
      const id = tab.dataset["tab"];
      const word = tab.querySelector("[data-word]");
      if (id !== undefined && word && !without.includes(id)) {
        widths.current.set(id, word.getBoundingClientRect().width);
      }
    }
    if (element.scrollWidth > element.clientWidth + 1) {
      if (short < losing.length) setShort(short + 1);
      return;
    }
    const last = without.at(-1);
    if (last === undefined) {
      if (short > 0) setShort(without.length);
      return;
    }
    const space = element.parentElement?.querySelector("[data-spacer]")?.clientWidth ?? 0;
    // a little over, so that a word does not come and go at the same width
    if (space - SPACER > (widths.current.get(last) ?? Infinity) + SPACER) setShort(short - 1);
  });

  return (
    <TabsList ref={list} aria-label={label}>
      {ids.map((id) => children(id, without.includes(id)))}
    </TabsList>
  );
}
