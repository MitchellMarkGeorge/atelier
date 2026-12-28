import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal as Xterm, type ITheme } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { cn } from "../../lib/cn.ts";
import { useThemeType } from "../../lib/theme.ts";
import { Button } from "../Button/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../Dialog/index.ts";
import { Icon } from "../Icon/index.ts";
import { Failed, Ready } from "../Icon/icons.ts";
import styles from "./TerminalTab.module.css";

/** What the consumer can do to the terminal: it holds the shell, and writes what it prints. */
export interface TerminalTabHandle {
  /** what the shell printed, escape codes and all */
  write: (data: string) => void;
  clear: () => void;
  focus: () => void;
  selectAll: () => void;
}

/**
 * `starting` has no shell yet. `running` is in use. `ended` keeps its output and offers to
 * start again. `failed` did not start.
 */
export type TerminalTabState = "starting" | "running" | "ended" | "failed";

export interface TerminalTabProps {
  ref?: Ref<TerminalTabHandle>;
  state?: TerminalTabState;
  /** what was printed before now: the old output after a restart, or what a finished command left */
  initialOutput?: string;
  /** what the person typed, for the shell */
  onData?: (data: string) => void;
  /** the terminal's size changed, in columns and rows */
  onResize?: (columns: number, rows: number) => void;
  /** how the command ended. Anything but 0 is an error */
  exitCode?: number;
  onStartAgain?: () => void;
  /** why it did not start, in a sentence */
  startError?: string;
  /** offered when it did not start: "Use zsh" */
  onUseAnotherShell?: () => void;
  /** sends the selected lines to the message box, which is the only way the agent sees them */
  onAddToPrompt?: (text: string) => void;
  /** something the agent left running: it can be read and stopped, and takes no keys */
  readOnly?: boolean;
  onStop?: () => void;
  /** reads the output line by line to a screen reader */
  screenReaderMode?: boolean;
  /** the terminal's name: "Terminal", or the command it is running */
  "aria-label"?: string;
  className?: string;
}

// the terminal's name for each colour, and the token's
const COLOURS = [
  ["black", "brightBlack", "black"],
  ["red", "brightRed", "red"],
  ["green", "brightGreen", "green"],
  ["yellow", "brightYellow", "yellow"],
  ["blue", "brightBlue", "blue"],
  ["magenta", "brightMagenta", "magenta"],
  ["cyan", "brightCyan", "cyan"],
  ["white", "brightWhite", "white"],
] as const;

/** A token's colour as the terminal needs it: `#rrggbb`, whatever colour space the token is in. */
function resolveColour(host: HTMLElement, value: string): string {
  const probe = document.createElement("span");
  probe.style.color = value;
  host.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return computed;
  context.fillStyle = computed;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

/** The terminal's colours, read from the tokens in force. */
function readTheme(host: HTMLElement): ITheme {
  const colour = (token: string) => resolveColour(host, `var(--${token})`);
  const theme: ITheme = {
    background: colour("background"),
    foreground: colour("foreground"),
    cursor: colour("foreground"),
    cursorAccent: colour("background"),
    selectionBackground: colour("accent"),
    selectionForeground: colour("accent-foreground"),
  };
  for (const [normal, bright, token] of COLOURS) {
    theme[normal] = colour(`terminal-${token}`);
    theme[bright] = colour(`terminal-bright-${token}`);
  }
  return theme;
}

/**
 * A real terminal for the owner's own commands, as a tab in the panel: the shell itself, with
 * no header and no window chrome. It is `xterm.js`, coloured from the tokens. The consumer
 * holds the shell: it writes what the shell prints through the ref, and is told what is typed.
 * Selecting text shows Add to prompt and Copy, and adding to a prompt is the only way the agent
 * sees anything from a terminal. The shell takes every key except Ctrl+`, F6 and the app's ⌘
 * shortcuts, so there is always a way out.
 */
export function TerminalTab({
  ref,
  state = "running",
  initialOutput,
  onData,
  onResize,
  exitCode,
  onStartAgain,
  startError,
  onUseAnotherShell,
  onAddToPrompt,
  readOnly = false,
  onStop,
  screenReaderMode = false,
  "aria-label": label = "Terminal",
  className,
}: TerminalTabProps) {
  const host = useRef<HTMLDivElement>(null);
  const terminal = useRef<Xterm>(null);
  const [selection, setSelection] = useState("");
  const themeType = useThemeType();
  // the latest callbacks, for a terminal that is made once
  const handlers = useRef({ onData, onResize });
  handlers.current = { onData, onResize };

  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const style = getComputedStyle(element);
    const xterm = new Xterm({
      fontFamily: style.getPropertyValue("--font-mono"),
      fontSize: Number.parseFloat(style.getPropertyValue("--text-code")) || 12,
      lineHeight: 1.4,
      theme: readTheme(element),
      // a program's own colours are held to the same contrast as ours
      minimumContrastRatio: 4.5,
      cursorBlink: false,
      disableStdin: readOnly,
      screenReaderMode,
      allowProposedApi: false,
    });
    const fit = new FitAddon();
    xterm.loadAddon(fit);
    xterm.open(element);
    fit.fit();
    // keys that belong to the app pass through, so there is always a way out of the shell
    xterm.attachCustomKeyEventHandler(
      (event) => !(event.key === "F6" || event.metaKey || (event.ctrlKey && event.key === "`")),
    );
    if (initialOutput !== undefined) xterm.write(initialOutput);
    const data = xterm.onData((typed) => handlers.current.onData?.(typed));
    const resize = xterm.onResize(({ cols, rows }) => handlers.current.onResize?.(cols, rows));
    const selected = xterm.onSelectionChange(() => setSelection(xterm.getSelection()));
    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(element);
    terminal.current = xterm;
    return () => {
      observer.disconnect();
      data.dispose();
      resize.dispose();
      selected.dispose();
      xterm.dispose();
      terminal.current = null;
    };
    // the terminal is made once: what it printed lives inside it
  }, []);

  useEffect(() => {
    if (host.current && terminal.current) terminal.current.options.theme = readTheme(host.current);
  }, [themeType]);
  useEffect(() => {
    if (terminal.current) {
      terminal.current.options.disableStdin = readOnly || state !== "running";
      terminal.current.options.screenReaderMode = screenReaderMode;
    }
  }, [readOnly, state, screenReaderMode]);

  useImperativeHandle(ref, () => ({
    write: (data) => terminal.current?.write(data),
    clear: () => terminal.current?.clear(),
    focus: () => terminal.current?.focus(),
    selectAll: () => terminal.current?.selectAll(),
  }));

  const lines = selection === "" ? 0 : selection.trimEnd().split("\n").length;
  let foot: ReactNode = null;
  if (state === "ended") {
    const failed = exitCode !== undefined && exitCode !== 0;
    foot = (
      <div role="status" className={styles.foot} data-failed={failed || undefined}>
        <Icon icon={failed ? Failed : Ready} />
        <span className={styles.ending}>
          {failed ? `Ended with an error (${exitCode})` : "Ended"}
        </span>
        {onStartAgain && (
          <Button variant="outline" size="sm" onClick={onStartAgain}>
            Start again
          </Button>
        )}
      </div>
    );
  } else if (state === "failed") {
    foot = (
      <div role="alert" className={styles.foot} data-failed>
        <Icon icon={Failed} />
        <span className={styles.ending}>{startError ?? "The terminal did not start."}</span>
        {onUseAnotherShell && (
          <Button variant="outline" size="sm" onClick={onUseAnotherShell}>
            Use another shell
          </Button>
        )}
      </div>
    );
  } else if (readOnly && onStop) {
    foot = (
      <div className={styles.foot}>
        <span className={styles.ending}>The agent left this running. It can only be read.</span>
        <Button variant="outline" size="sm" onClick={onStop}>
          Stop
        </Button>
      </div>
    );
  }

  return (
    <div data-slot="terminal-tab" data-state={state} className={cn(styles.root, className)}>
      {state === "starting" && (
        <p role="status" className={styles.starting}>
          Starting the shell
        </p>
      )}
      <div ref={host} role="group" aria-label={label} className={styles.shell} />
      {selection !== "" && (
        <div role="toolbar" aria-label="Selected text" className={styles.selection}>
          {onAddToPrompt && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onAddToPrompt(selection);
                terminal.current?.clearSelection();
              }}
            >
              Add to prompt
              <span className={styles.srOnly}>
                , {lines} {lines === 1 ? "line" : "lines"}
              </span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(selection);
              terminal.current?.clearSelection();
            }}
          >
            Copy
          </Button>
        </div>
      )}
      {foot}
    </div>
  );
}

export interface TerminalCloseConfirmProps {
  open: boolean;
  /** what is running: "pnpm dev" */
  command: string;
  /** what stopping it means: "It is running at localhost:3000." */
  detail?: string;
  onKeepOpen: () => void;
  onStopAndClose: () => void;
}

/**
 * Asked before a terminal that is running something closes: "Stop pnpm dev?". With nothing
 * running a terminal closes at once and this is never shown.
 */
export function TerminalCloseConfirm({
  open,
  command,
  detail,
  onKeepOpen,
  onStopAndClose,
}: TerminalCloseConfirmProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onKeepOpen();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Stop {command}?</AlertDialogTitle>
          <AlertDialogDescription>
            {detail === undefined ? "" : `${detail} `}Closing the tab stops it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it open</AlertDialogCancel>
          <AlertDialogAction onClick={onStopAndClose}>Stop and close</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
