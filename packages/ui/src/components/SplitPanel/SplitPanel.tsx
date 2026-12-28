import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { IconButton } from "../Button/index.ts";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "../ContextMenu/index.ts";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
} from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, Close, type IconComponent } from "../Icon/icons.ts";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../Resizable/index.ts";
import { Tabs, TabsContent, TabsCount, TabsTrigger } from "../Tabs/index.ts";
import { Tooltip, TooltipContent, TooltipTrigger } from "../Tooltip/index.ts";
import { FittingTabs } from "./FittingTabs.tsx";
import styles from "./SplitPanel.module.css";

export interface PanelTab {
  id: string;
  /** the tab's word: "Changes", or what a terminal is running */
  label: string;
  icon?: IconComponent;
  /** after the word: "3", "2/4" */
  count?: string;
  /** what the count means, for the tab's name: "3 files", "2 of 4 done" */
  countLabel?: string;
  /** the view */
  content: ReactNode;
  /** the tab can be closed: a file, a subagent, a terminal */
  onClose?: () => void;
}

type Pane = "upper" | "lower";

export interface SplitPanelProps {
  /** every tab of the panel, in order. A view is in one pane only */
  tabs: readonly PanelTab[];
  /** the ids of the tabs in the lower pane. Empty, or left out: one pane */
  lower?: readonly string[];
  /** the tab shown in the upper pane. Left out, the first one */
  selected?: string;
  onSelectedChange?: (id: string) => void;
  /** the tab shown in the lower pane */
  lowerSelected?: string;
  onLowerSelectedChange?: (id: string) => void;
  /** a tab was sent to the other pane, from its menu or with ⌥⌘↓ and ⌥⌘↑ */
  onMove?: (id: string, to: Pane) => void;
  /** the lower pane's ×: its tabs go back up, and nothing is stopped */
  onCloseSplit?: () => void;
  /** `+` on a pane's strip: opens any other view there */
  onAdd?: (pane: Pane) => void;
  /** how much of the height the upper pane takes at first, as a percentage */
  defaultPosition?: number;
  onPositionChange?: (position: number) => void;
  /** before the upper tabs, while the panel is expanded: the session's title and a divider */
  lead?: ReactNode;
  /** the end of the upper strip: Open in your editor, Expand, Close workspace. They act on both panes */
  actions?: ReactNode;
  /** what the panel says with nothing open */
  empty?: ReactNode;
  className?: string;
}

/**
 * The panel: one pane of tabs, or two, one above the other. Each pane is `background` with a
 * `border` outline and `radius-xl`, and its strip is its tabs and a `+`. The gap between two
 * panes drags, and a double-click makes them even; each keeps at least 160px. A tab moves to
 * the other pane from its menu (right-click, or Shift+F10) or with ⌥⌘↓ and ⌥⌘↑; the move is
 * announced and focus goes with the tab. Two panes at most, never side by side.
 */
export function SplitPanel({
  tabs,
  lower = [],
  selected,
  onSelectedChange,
  lowerSelected,
  onLowerSelectedChange,
  onMove,
  onCloseSplit,
  onAdd,
  defaultPosition = 50,
  onPositionChange,
  lead,
  actions,
  empty,
  className,
}: SplitPanelProps) {
  const lowerTabs = tabs.filter((tab) => lower.includes(tab.id));
  const upperTabs = tabs.filter((tab) => !lower.includes(tab.id));
  const split = lowerTabs.length > 0 && upperTabs.length > 0;

  const [innerUpper, setInnerUpper] = useState<string>();
  const [innerLower, setInnerLower] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef<string>(undefined);

  // focus goes with a tab that moved
  useEffect(() => {
    if (moved.current === undefined) return;
    root.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(moved.current)}"]`)?.focus();
    moved.current = undefined;
  });

  const move = (tab: PanelTab, to: Pane) => {
    if (!onMove) return;
    moved.current = tab.id;
    setAnnouncement(`${tab.label} moved ${to === "lower" ? "below" : "up"}`);
    // the moved tab is the one shown where it lands
    if (to === "lower") setInnerLower(tab.id);
    else setInnerUpper(tab.id);
    onMove(tab.id, to);
  };

  const pane = (which: Pane, own: readonly PanelTab[]) => {
    const wanted = which === "upper" ? (selected ?? innerUpper) : (lowerSelected ?? innerLower);
    const value = own.some((tab) => tab.id === wanted) ? wanted : own[0]?.id;
    const other: Pane = which === "upper" ? "lower" : "upper";
    // a pane's last tab stays: the split closes when it leaves, and one pane cannot empty itself
    const canMove = onMove !== undefined && (which === "lower" || own.length > 1);
    const onKeyDown = (tab: PanelTab) => (event: KeyboardEvent) => {
      const key = which === "upper" ? "ArrowDown" : "ArrowUp";
      if (canMove && event.key === key && event.altKey && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        move(tab, other);
      }
    };
    return (
      <section
        data-slot="split-panel-pane"
        aria-label={which === "upper" ? "Panel" : "Panel, below"}
        className={styles.pane}
      >
        <Tabs
          value={value ?? null}
          onValueChange={(next: string) => {
            if (which === "upper") {
              setInnerUpper(next);
              onSelectedChange?.(next);
            } else {
              setInnerLower(next);
              onLowerSelectedChange?.(next);
            }
          }}
          className={styles.tabs}
        >
          <div className={styles.strip}>
            {which === "upper" && lead}
            <FittingTabs
              label={which === "upper" ? "Panel views" : "Panel views, below"}
              ids={own.map((tab) => tab.id)}
              selected={value}
            >
              {(id, short) => {
                const tab = own.find((candidate) => candidate.id === id);
                if (!tab) return null;
                // without an icon there would be nothing left
                const hidesWord = short && tab.icon !== undefined;
                const trigger = (
                  <TabsTrigger value={tab.id} data-tab={tab.id} onKeyDown={onKeyDown(tab)}>
                    {tab.icon && <Icon icon={tab.icon} />}
                    <span data-word className={hidesWord ? styles.srOnly : undefined}>
                      {tab.label}
                    </span>
                    {tab.count !== undefined && (
                      <TabsCount label={tab.countLabel ?? tab.count}>{tab.count}</TabsCount>
                    )}
                  </TabsTrigger>
                );
                return (
                  <ContextMenu key={tab.id}>
                    <Tooltip disabled={!hidesWord}>
                      <TooltipTrigger render={<ContextMenuTrigger render={trigger} />} />
                      <TooltipContent side="bottom">{tab.label}</TooltipContent>
                    </Tooltip>
                    <ContextMenuContent>
                      <DropdownMenuItem disabled={!canMove} onClick={() => move(tab, other)}>
                        {which === "upper" ? "Move below" : "Move up"}
                        <DropdownMenuShortcut>
                          {which === "upper" ? "⌥⌘↓" : "⌥⌘↑"}
                        </DropdownMenuShortcut>
                      </DropdownMenuItem>
                      {tab.onClose && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={tab.onClose}>Close</DropdownMenuItem>
                        </>
                      )}
                    </ContextMenuContent>
                  </ContextMenu>
                );
              }}
            </FittingTabs>
            {onAdd && (
              <IconButton
                icon={Add}
                label={which === "upper" ? "Open another view" : "Open another view below"}
                size="sm"
                onClick={() => onAdd(which)}
              />
            )}
            <span data-spacer className={styles.spacer} />
            {which === "upper"
              ? actions
              : onCloseSplit && (
                  <IconButton
                    icon={Close}
                    label="Close the split"
                    size="sm"
                    onClick={onCloseSplit}
                  />
                )}
          </div>
          {own.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className={styles.view}>
              {tab.content}
            </TabsContent>
          ))}
          {own.length === 0 && <div className={styles.view}>{empty}</div>}
        </Tabs>
      </section>
    );
  };

  return (
    <div
      ref={root}
      data-slot="split-panel"
      data-split={split || undefined}
      className={cn(styles.root, className)}
    >
      {split ? (
        <ResizablePanelGroup
          orientation="vertical"
          defaultLayout={{ upper: defaultPosition, lower: 100 - defaultPosition }}
          onLayoutChanged={(layout) => {
            if (layout.upper !== undefined) onPositionChange?.(layout.upper);
          }}
        >
          <ResizablePanel id="upper" minSize={MIN_PANE}>
            {pane("upper", upperTabs)}
          </ResizablePanel>
          <ResizableHandle aria-label="Resize the panel’s two panes" />
          <ResizablePanel id="lower" minSize={MIN_PANE}>
            {pane("lower", lowerTabs)}
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        // one pane holds every tab, wherever it was
        pane("upper", tabs)
      )}
      <span aria-live="polite" className={styles.srOnly}>
        {announcement}
      </span>
    </div>
  );
}

/** each pane keeps at least this many pixels */
const MIN_PANE = 160;
