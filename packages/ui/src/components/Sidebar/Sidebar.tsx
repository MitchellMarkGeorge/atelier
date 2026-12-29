import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "../../lib/cn.ts";
import { usePresence } from "../../lib/usePresence.ts";
import { IconButton, type IconButtonProps } from "../Button/index.ts";
import { Sidebar as SidebarIcon } from "../Icon/icons.ts";
import { ScrollArea } from "../ScrollArea/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./Sidebar.module.css";

interface SidebarContextValue {
  open: boolean;
  /** `still`: the page did it and not the person, as when it first opens, so nothing moves */
  setOpen: (open: boolean, still?: boolean) => void;
  still: boolean;
  toggle: () => void;
  /** shown over the page while the toggle is pointed at or focused */
  peeking: boolean;
  setPeeking: (peeking: boolean) => void;
  sidebar: RefObject<HTMLElement | null>;
  /** the toggle's wrapper: the button itself is inside a tooltip */
  trigger: RefObject<HTMLSpanElement | null>;
  /** when it was last hidden: its toggle may then arrive under the pointer, which nobody moved */
  hiddenAt: RefObject<number>;
  /** focus is being handed back to the toggle, which must not bring the sidebar out again */
  returning: RefObject<boolean>;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);
/** true for what is inside the sidebar: its own toggle leaves with it, so focus cannot return there */
const InsideSidebarContext = createContext(false);

/** The sidebar's state, for anything under a `SidebarProvider`. */
export function useSidebar(): SidebarContextValue {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used inside a SidebarProvider");
  return context;
}

export interface SidebarProviderProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/**
 * Holds whether the sidebar is shown, for the sidebar and for its toggle, which sits outside it
 * while it is hidden. ⌘B shows and hides it.
 */
export function SidebarProvider({
  open: controlled,
  defaultOpen = true,
  onOpenChange,
  children,
}: SidebarProviderProps) {
  const [inner, setInner] = useState(defaultOpen);
  const [peeking, setPeeking] = useState(false);
  const [still, setStill] = useState(false);
  const open = controlled ?? inner;
  const sidebar = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  const returning = useRef(false);
  const hiddenAt = useRef(-Infinity);
  const setOpen = useCallback(
    (next: boolean, isStill = false) => {
      setStill(isStill);
      if (!next) hiddenAt.current = performance.now();
      setInner(next);
      setPeeking(false);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  const toggle = useCallback(() => setOpen(!open), [open, setOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "b" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  const value = useMemo(
    () => ({
      open,
      setOpen,
      still,
      toggle,
      peeking,
      setPeeking,
      sidebar,
      trigger,
      returning,
      hiddenAt,
    }),
    [open, setOpen, still, toggle, peeking],
  );
  return <SidebarContext value={value}>{children}</SidebarContext>;
}

export interface SidebarProps extends ComponentProps<"nav"> {
  /** what the sidebar lists: "Sessions" */
  "aria-label": string;
}

/**
 * The sidebar: a column on the window itself, `size-rail` wide, with no edge of its own. Hidden
 * means gone: there is no strip of icons. The panes close over it, and its words keep their
 * places meanwhile. While its toggle is pointed at or focused it lies
 * over the page, and leaves when the pointer or focus does, or on Esc.
 */
export function Sidebar({ className, onMouseLeave, onBlur, ...props }: SidebarProps) {
  const { open, still, peeking, setPeeking, sidebar, trigger, returning } = useSidebar();
  // lying over the page, it comes and goes at once
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    wasOpen.current = open;
  });
  const { present, phase } = usePresence(
    open || peeking,
    sidebar,
    still || !(open || wasOpen.current),
  );
  if (!present) return null;
  return (
    <InsideSidebarContext value>
      <nav
        ref={sidebar}
        data-slot="sidebar"
        data-state={open ? "open" : peeking ? "peek" : "closed"}
        data-phase={phase}
        data-still={still || undefined}
        inert={phase === "leaving"}
        className={cn(styles.sidebar, className)}
        onMouseLeave={(event) => {
          onMouseLeave?.(event);
          // focus inside keeps it open for the keyboard
          if (!event.currentTarget.contains(document.activeElement)) setPeeking(false);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          const next = event.relatedTarget;
          if (next instanceof Node && event.currentTarget.contains(next)) return;
          if (!(next instanceof Node && trigger.current?.contains(next))) setPeeking(false);
        }}
        // caught on the way down: a tooltip on the focused button would keep Esc for itself
        onKeyDownCapture={(event) => {
          if (event.key === "Escape" && !open) {
            setPeeking(false);
            returning.current = true;
            trigger.current?.querySelector("button")?.focus();
          }
        }}
        {...props}
      />
    </InsideSidebarContext>
  );
}

/** in milliseconds: a little more than the sidebar takes to go */
const JUST_HIDDEN = 400;

export interface SidebarTriggerProps extends Omit<IconButtonProps, "icon" | "label"> {
  /** another session waits for the viewer: a dot shows while the sidebar is hidden */
  needsYou?: boolean;
}

/**
 * Shows and hides the sidebar. Hidden, pointing at it or focusing it brings the sidebar over the
 * page, and a click keeps it open. A `warning` dot means another session waits for the viewer,
 * and the button's name says so.
 */
export function SidebarTrigger({ needsYou = false, className, ...props }: SidebarTriggerProps) {
  const { open, toggle, setPeeking, sidebar, trigger, returning, hiddenAt } = useSidebar();
  const showDot = needsYou && !open;
  const inside = useContext(InsideSidebarContext);
  return (
    <span
      ref={inside ? undefined : trigger}
      data-slot="sidebar-trigger"
      className={cn(styles.trigger, className)}
    >
      <IconButton
        icon={SidebarIcon}
        label={`${open ? "Hide sidebar" : "Show sidebar"}${showDot ? ", a session needs you" : ""}`}
        keys="⌘B"
        size="sm"
        aria-expanded={open}
        onClick={toggle}
        onMouseEnter={() => {
          if (!open && performance.now() - hiddenAt.current > JUST_HIDDEN) setPeeking(true);
        }}
        onFocus={() => {
          if (!open && !returning.current) setPeeking(true);
          returning.current = false;
        }}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (!(next instanceof Node && sidebar.current?.contains(next))) setPeeking(false);
        }}
        {...props}
      />
      {showDot && <StatusDot state="waiting" className={cn(styles.needs)} />}
    </span>
  );
}

/** The top of the sidebar, as tall as the strips beside it. Its empty part moves the window. */
export function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-header" className={cn(styles.header, className)} {...props} />;
}

export interface SidebarContentProps extends ComponentProps<typeof ScrollArea> {
  "aria-label": string;
}

/** The part that scrolls. The header and the foot do not. */
export function SidebarContent({ className, children, ...props }: SidebarContentProps) {
  return (
    <ScrollArea data-slot="sidebar-content" className={cn(styles.content, className)} {...props}>
      <div className={styles.contentInner}>{children}</div>
    </ScrollArea>
  );
}

export function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-footer" className={cn(styles.footer, className)} {...props} />;
}

const GroupContext = createContext<string | undefined>(undefined);

/** One section: a labelled group. Its `SidebarGroupLabel` names it. */
export function SidebarGroup({ className, ...props }: ComponentProps<"div">) {
  const labelId = useId();
  return (
    <GroupContext value={labelId}>
      <div
        role="group"
        aria-labelledby={labelId}
        data-slot="sidebar-group"
        className={cn(styles.group, className)}
        {...props}
      />
    </GroupContext>
  );
}

export interface SidebarGroupLabelProps extends ComponentProps<"div"> {
  /** after the label: a count, or a `SidebarGroupAction` */
  end?: ReactNode;
}

export function SidebarGroupLabel({ end, className, children, ...props }: SidebarGroupLabelProps) {
  const labelId = useContext(GroupContext);
  return (
    <div data-slot="sidebar-group-label" className={cn(styles.groupLabel, className)} {...props}>
      <span id={labelId} className={styles.grow}>
        {children}
      </span>
      {end}
    </div>
  );
}

/** A count beside a label or a row: "1". */
export function SidebarMenuBadge({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="sidebar-menu-badge" className={cn(styles.badge, className)} {...props} />;
}

export function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="sidebar-menu" className={cn(styles.menu, className)} {...props} />;
}

export function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" className={cn(styles.menuItem, className)} {...props} />;
}

export type SidebarMenuButtonProps = useRender.ComponentProps<"button"> & {
  /** the page this row leads to is the one shown */
  isActive?: boolean;
};

/**
 * A row of the sidebar: an icon, a label, then a shortcut or a count. A button unless `render`
 * makes it a link. A shortcut inside it shows only while the row is pointed at or focused.
 */
export function SidebarMenuButton({
  isActive = false,
  className,
  render,
  ...props
}: SidebarMenuButtonProps) {
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      {
        className: cn(styles.menuButton, className),
        ...(render === undefined ? { type: "button" as const } : {}),
        ...(isActive ? { "aria-current": "page" as const } : {}),
      },
      props,
    ),
    state: { slot: "sidebar-menu-button" },
  });
}

/** A hairline between sections. */
export function SidebarSeparator({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="separator"
      data-slot="sidebar-separator"
      className={cn(styles.separator, className)}
      {...props}
    />
  );
}
