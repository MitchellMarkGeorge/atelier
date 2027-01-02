import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "../../lib/cn.ts";
import { usePresence } from "../../lib/usePresence.ts";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../Resizable/index.ts";
import { Sheet, SheetContent, SheetTitle } from "../Sheet/index.ts";
import { SidebarProvider, useSidebar } from "../Sidebar/index.ts";
import styles from "./SessionShell.module.css";

/**
 * `shown` is beside the conversation. `hidden` gives the conversation the whole width.
 * `expanded` gives the panel the conversation's space, for long code.
 */
export type PanelState = "shown" | "hidden" | "expanded";

/** `wide` has all three regions. `medium` hides the sidebar. `narrow` makes the panel a sheet. */
type ShellSize = "wide" | "medium" | "narrow";

/** the widths at which the frame changes: the sidebar hides below the first, the panel below the second */
const MEDIUM_BELOW = 1280;
const NARROW_BELOW = 900;
/** the conversation and the panel never go below these, in pixels */
const THREAD_MIN = 360;
const OUTPUT_MIN = 480;

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

export interface SessionShellProps {
  /** the `AppSidebar` */
  sidebar: ReactNode;
  /** the conversation: a `SessionThread` */
  thread: ReactNode;
  /** the panel: a `SplitPanel`. Left out, there is no panel */
  panel?: ReactNode;
  panelState?: PanelState;
  /** the narrow frame closes the panel's sheet through this */
  onPanelStateChange?: (state: PanelState) => void;
  /** under the panel while it is expanded: one line that stands in for the conversation, then the composer */
  expandedFooter?: ReactNode;
  sidebarOpen?: boolean;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  /** how much of the width the panel takes at first, as a percentage of the two panes */
  defaultPanelSize?: number;
  onPanelSizeChange?: (size: number) => void;
  className?: string;
}

/**
 * The frame of the session screen. The window is `sidebar`; the sidebar lies directly on it, and
 * the conversation and the panel are two panes, `size-pane-gap` apart and from the edge. The
 * conversation is always on the left and the panel on the right. Every participant gets this
 * same frame. The gap between the two panes drags, and the panel never goes below
 * `size-output-min`. Below 1280px of its own width the sidebar hides, and below 900px the panel
 * becomes a sheet over the conversation. The sidebar and the panel take `duration-settle` to open
 * and close; dragging the gap is immediate, and so is expanding the panel. F6 moves between the sidebar, the conversation and the
 * panel.
 */
export function SessionShell({
  sidebarOpen,
  defaultSidebarOpen = true,
  onSidebarOpenChange,
  ...props
}: SessionShellProps) {
  return (
    <SidebarProvider
      defaultOpen={defaultSidebarOpen}
      {...(sidebarOpen === undefined ? {} : { open: sidebarOpen })}
      {...(onSidebarOpenChange ? { onOpenChange: onSidebarOpenChange } : {})}
    >
      <Frame {...props} />
    </SidebarProvider>
  );
}

/** F6 moves between the sidebar, the conversation and the panel's panes. */
function moveBetweenRegions(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== "F6") return;
  const regions = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      '[data-slot="sidebar"], [data-slot="session-thread"], [data-slot="split-panel-pane"]',
    ),
  ];
  if (regions.length === 0) return;
  event.preventDefault();
  const at = regions.findIndex((region) => region.contains(document.activeElement));
  const step = event.shiftKey ? -1 : 1;
  const next = regions[(at + step + regions.length) % regions.length];
  (next?.querySelector<HTMLElement>(FOCUSABLE) ?? next)?.focus();
}

function Frame({
  sidebar,
  thread,
  panel,
  panelState = "shown",
  onPanelStateChange,
  expandedFooter,
  defaultPanelSize = 50,
  onPanelSizeChange,
  className,
}: Omit<SessionShellProps, "sidebarOpen" | "defaultSidebarOpen" | "onSidebarOpenChange">) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<ShellSize>("wide");
  const { setOpen, still } = useSidebar();
  // the latest, for an observer that is made once
  const hideSidebar = useRef((_still: boolean) => {});
  hideSidebar.current = (isStill) => setOpen(false, isStill);

  // the frame answers to its own width, so half a window behaves like a small one
  useEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    let previous: ShellSize | undefined;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? element.clientWidth;
      const next: ShellSize =
        width < NARROW_BELOW ? "narrow" : width < MEDIUM_BELOW ? "medium" : "wide";
      if (next === previous) return;
      // the sidebar hides when the frame stops being wide. It can still be brought back
      if (next !== "wide" && (previous === "wide" || previous === undefined)) {
        hideSidebar.current(previous === undefined);
      }
      previous = next;
      setSize(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const hasPanel = panel !== undefined && panelState !== "hidden";
  const expanded = hasPanel && panelState === "expanded" && size !== "narrow";
  const beside = hasPanel && !expanded && size !== "narrow";
  // it opens and closes beside the conversation. To and from the other two places it just goes
  const elsewhere = expanded || size === "narrow";
  const wasElsewhere = useRef(elsewhere);
  useLayoutEffect(() => {
    wasElsewhere.current = elsewhere;
  });
  const side = useRef<HTMLDivElement>(null);
  const { present, phase } = usePresence(beside, side, elsewhere || wasElsewhere.current);
  // how wide it was left, for when it comes back
  const [panelSize, setPanelSize] = useState(defaultPanelSize);
  const share: Record<string, string> = { "--panel-share": String(panelSize / 100) };
  const output = (
    <aside data-slot="session-output" aria-label="Output" className={styles.output}>
      {panel}
    </aside>
  );

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- one key, heard from anywhere in the frame
    <div
      ref={root}
      data-slot="session-shell"
      data-size={size}
      data-panel={hasPanel ? panelState : "hidden"}
      className={cn(styles.shell, className)}
      onKeyDown={moveBetweenRegions}
    >
      {sidebar}
      <div className={styles.panes} data-still={still || undefined} style={share}>
        {/* the conversation stays where it was, out of sight, while the panel is expanded */}
        <div className={styles.whole} hidden={expanded}>
          <ResizablePanelGroup
            orientation="horizontal"
            defaultLayout={{ thread: 100 - defaultPanelSize, output: defaultPanelSize }}
            onLayoutChanged={(layout) => {
              if (layout.output === undefined || !beside) return;
              setPanelSize(layout.output);
              onPanelSizeChange?.(layout.output);
            }}
          >
            <ResizablePanel
              id="thread"
              minSize={THREAD_MIN}
              data-slot="session-main"
              data-phase={phase}
            >
              {thread}
            </ResizablePanel>
            {present && (
              <ResizableHandle
                aria-label="Resize the conversation and the panel"
                data-phase={phase}
                className={cn(styles.gap)}
              />
            )}
            {present && (
              <ResizablePanel
                id="output"
                minSize={OUTPUT_MIN}
                defaultSize={`${panelSize}%`}
                elementRef={side}
                data-slot="session-side"
                data-phase={phase}
                inert={phase === "leaving"}
              >
                {output}
              </ResizablePanel>
            )}
          </ResizablePanelGroup>
        </div>
        {expanded && (
          <div className={styles.whole}>
            {output}
            {expandedFooter !== undefined && (
              <div className={styles.expandedFooter}>
                <div className={styles.column}>{expandedFooter}</div>
              </div>
            )}
          </div>
        )}
      </div>
      {size === "narrow" && panel !== undefined && (
        <Sheet
          open={panelState !== "hidden"}
          onOpenChange={(open) => {
            if (!open) onPanelStateChange?.("hidden");
          }}
        >
          <SheetContent side="right" showCloseButton={false} className={styles.narrowPanel}>
            <SheetTitle className={styles.srOnly}>Panel</SheetTitle>
            {panel}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export interface SessionThreadProps extends Omit<ComponentProps<"main">, "children"> {
  /** the strip: a `TopBar` */
  header: ReactNode;
  /** pinned under the strip: the context strip */
  context?: ReactNode;
  /** the conversation and timeline, which scroll: a `MessageScroller` */
  children: ReactNode;
  /**
   * Pinned to the bottom, in one column capped at `size-thread-max`: a banner, the folded plan,
   * anything the agent is asking in a `Fold`, the composer, and for the owner the row beneath it.
   */
  footer?: ReactNode;
}

/**
 * The conversation's pane: `main`, with its strip at the top, the conversation scrolling under
 * it, and the composer pinned to the bottom. The column is capped at `size-thread-max`: a wider
 * pane adds margin, not line length.
 */
export function SessionThread({
  header,
  context,
  children,
  footer,
  className,
  ...props
}: SessionThreadProps) {
  return (
    <main
      data-slot="session-thread"
      tabIndex={-1}
      className={cn(styles.thread, className)}
      {...props}
    >
      {header}
      {context !== undefined && (
        <div className={styles.context}>
          <div className={styles.column}>{context}</div>
        </div>
      )}
      <div className={styles.body}>{children}</div>
      {footer !== undefined && (
        <div className={styles.foot}>
          <div className={styles.column}>{footer}</div>
        </div>
      )}
    </main>
  );
}

/** The thread's column, for what scrolls: `size-thread-max` wide at most, centred. */
export function SessionThreadColumn({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="session-thread-column" className={cn(styles.column, className)} {...props} />
  );
}
