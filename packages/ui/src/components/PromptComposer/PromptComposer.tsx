import {
  useEffect,
  useId,
  useRef,
  useState,
  ViewTransition,
  type ComponentProps,
  type ReactNode,
} from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { cn } from "../../lib/cn.ts";
import { useMovingList } from "../../lib/useMovingList.ts";
import { IconButton } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { AddToQueue, Close, MoveUp, Rename, Send, Stop } from "../Icon/icons.ts";
import {
  MentionMenu,
  menuItemId,
  menuItems,
  type MentionMenuGroup,
  type MentionMenuItem,
} from "../MentionMenu/index.ts";
import {
  composerExtensions,
  pastedText,
  type ComposerKeys,
  type ComposerMenu,
  type MenuQuery,
  type MenuTrigger,
} from "./editor.ts";
import styles from "./PromptComposer.module.css";
import { toDocument, toText } from "./markdown.ts";

/**
 * `idle` is free to take a prompt. `working` is in a turn. `subagents` has replied but left
 * subagents running: it is free, so a prompt runs straight away.
 */
export type ComposerAgentState = "idle" | "working" | "subagents";

export interface QueuedPrompt {
  id: string;
  text: string;
}

export interface PromptComposerQueueProps extends Omit<ComponentProps<"ol">, "children"> {
  /** the owner's pending prompts, in the order they will run */
  items: readonly QueuedPrompt[];
  onEdit?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onRemove?: (id: string) => void;
}

/**
 * The owner's pending prompts in run order. Nobody else has a queue. Each can be edited, moved
 * up and removed. A new one is announced politely: "Prompt queued, position 2". When the order
 * changes the rows go to their new places, so it is plain which one moved.
 */
export function PromptComposerQueue({
  items,
  onEdit,
  onMoveUp,
  onRemove,
  className,
  ...props
}: PromptComposerQueueProps) {
  const list = useMovingList<HTMLOListElement>();
  const [announcement, setAnnouncement] = useState("");
  const previous = useRef(items.length);
  useEffect(() => {
    if (items.length > previous.current) setAnnouncement(`Prompt queued, position ${items.length}`);
    previous.current = items.length;
  }, [items.length]);

  return (
    <>
      <ol
        ref={list}
        data-slot="prompt-composer-queue"
        aria-label="Queued prompts"
        className={cn(styles.queue, className)}
        {...props}
      >
        {items.map((item, index) => (
          <li key={item.id} className={styles.queued}>
            <span className={styles.position}>{index + 1}</span>
            <span className={styles.queuedText}>{item.text}</span>
            {onEdit && (
              <IconButton
                icon={Rename}
                label={`Edit queued prompt ${index + 1}`}
                size="sm"
                onClick={() => onEdit(item.id)}
              />
            )}
            {onMoveUp && index > 0 && (
              <IconButton
                icon={MoveUp}
                label={`Move queued prompt ${index + 1} up`}
                size="sm"
                onClick={() => onMoveUp(item.id)}
              />
            )}
            {onRemove && (
              <IconButton
                icon={Close}
                label={`Remove queued prompt ${index + 1}`}
                size="sm"
                onClick={() => onRemove(item.id)}
              />
            )}
          </li>
        ))}
      </ol>
      <span aria-live="polite" className={styles.srOnly}>
        {announcement}
      </span>
    </>
  );
}

export interface PromptComposerProps extends Omit<
  ComponentProps<"form">,
  "onSubmit" | "children" | "defaultValue"
> {
  /**
   * the text, when the parent holds it. It is the Markdown string that is sent: code between
   * backticks, fenced code blocks, lists, links, and `@name` for a mention
   */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** sends the prompt, or adds it to the queue while the agent works */
  onSubmit?: (text: string) => void;
  /** the input's name, and what it says when empty: "Tell Claude what to do, or @ someone" */
  placeholder: string;
  /** what the owner's agent is doing. Leave it out for everyone else, who cannot stop it */
  agentState?: ComposerAgentState;
  /** stops the agent and every subagent. Only the owner has it */
  onStop?: () => void;
  /** the names that are chips after an `@`: people, agents and files. "Jonas", "src/cart.ts" */
  mentions?: readonly string[];
  /**
   * what typing `@` or `/` offers, for what is typed after it. Called as it changes, so results
   * that arrive later show when the parent renders again
   */
  menus?: Partial<Record<MenuTrigger, (query: string) => readonly MentionMenuGroup[]>>;
  /** a row was chosen: a command to run, or someone who was mentioned */
  onMenuPick?: (item: MentionMenuItem) => void;
  /** `home` starts a session: larger text and more room. It sits in a `PromptComposerTray` */
  variant?: "session" | "home";
  /** who else is writing: "Maya is writing" */
  typing?: ReactNode;
  /** the owner's `PromptComposerQueue` */
  queue?: ReactNode;
  /** above the input: a pill for a suggestion being sent, or attachments */
  above?: ReactNode;
  /** the bar's leading controls: the add button, then the agent picker or an `@` button */
  start?: ReactNode;
  /** beside Send: who will see the answer, or what else the message does ("Invites Jonas.") */
  note?: ReactNode;
  /** the row beneath, for the owner: permission mode, anything still running, the context ring */
  below?: ReactNode;
}

/**
 * Where anyone writes: the owner to their agent, everyone to each other. A `card` surface with
 * an `input` outline, `radius-xl` and `shadow-lifted`; focus turns the outline `ring`. Enter
 * sends, or queues while the agent works. Shift+Enter adds a line. Esc stops the owner's agent.
 * The one button at the end is Send, Stop or Add to queue, by what the agent is doing and whether
 * there is text.
 *
 * The input is a Tiptap editor, so code, lists, links and mentions show as they will in the
 * thread. Its value stays a plain Markdown string, with nothing escaped. In a list Enter adds an
 * item, in a code block it adds a line, and Mod+Enter sends from anywhere.
 */
export function PromptComposer({
  value,
  defaultValue = "",
  onValueChange,
  onSubmit,
  placeholder,
  agentState,
  onStop,
  mentions = [],
  menus,
  onMenuPick,
  variant = "session",
  typing,
  queue,
  above,
  start,
  note,
  below,
  className,
  ...props
}: PromptComposerProps) {
  const [text, setText] = useState(value ?? defaultValue);
  const hasText = text.trim() !== "";
  // what the editor last said, so a value the parent only echoes back does not reset it
  const written = useRef(text);
  const keys = useRef<ComposerKeys>({ submit: () => {}, stop: () => false, placeholder });
  const names = useRef(mentions);

  const menuId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [typed, setTyped] = useState<MenuQuery>();
  const groups = typed === undefined ? [] : (menus?.[typed.trigger]?.(typed.query) ?? []);
  const items = menuItems(groups);
  const [highlighted, setHighlighted] = useState<string>();
  // the first row, until the arrows or the pointer say otherwise
  const active = items.find((item) => item.id === highlighted) ?? items[0];
  const menu = useRef<ComposerMenu>({
    has: () => false,
    open: () => false,
    change: () => {},
    key: () => false,
  });
  names.current = mentions;

  const content = useRef<HTMLDivElement>(null);
  const editor = useEditor({
    extensions: composerExtensions(keys, menu),
    content: toDocument(text, mentions).toJSON(),
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": placeholder,
        ...(menus === undefined ? {} : { "aria-autocomplete": "list" }),
        class: styles.input ?? "",
      },
      clipboardTextParser: (pasted, context) => pastedText(pasted, names.current, context),
    },
    // a press elsewhere closes the menu. A press on it does not take the focus
    onBlur: () => setTyped(undefined),
    onUpdate: ({ editor: updated }) => {
      const next = toText(updated.state.doc);
      written.current = next;
      setText(next);
      onValueChange?.(next);
    },
  });

  const pick = (item: MentionMenuItem) => {
    if (typed === undefined) return;
    if (item.mention !== undefined) {
      editor
        .chain()
        .focus()
        .insertContentAt(typed.range, [
          { type: "mention", attrs: { label: item.mention } },
          { type: "text", text: " " },
        ])
        .run();
    } else if (!item.keepsText) {
      editor.chain().focus().deleteRange(typed.range).run();
    }
    onMenuPick?.(item);
  };
  menu.current = {
    has: (trigger) => menus?.[trigger] !== undefined,
    open: () => active !== undefined,
    change: (query) => {
      setTyped(query);
      setHighlighted(undefined);
    },
    key: (event) => {
      if (active === undefined || event.isComposing) return false;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = (items.indexOf(active) + step + items.length) % items.length;
        setHighlighted(items[next]?.id);
        return true;
      }
      if (event.key !== "Enter" && event.key !== "Tab") return false;
      pick(active);
      return true;
    },
  };
  const activeId = active === undefined ? undefined : menuItemId(menuId, active.id);
  useEffect(() => {
    // when a screen changes in a transition this can run before the editor is on the page
    const field = content.current?.querySelector('[role="textbox"]');
    if (!field) return;
    if (activeId === undefined) {
      field.removeAttribute("aria-controls");
      field.removeAttribute("aria-activedescendant");
    } else {
      field.setAttribute("aria-controls", menuId);
      field.setAttribute("aria-activedescendant", activeId);
    }
  }, [activeId, menuId]);

  const submit = () => {
    // what the editor last said, which may be a letter ahead of what was last drawn
    if (written.current.trim() === "") return;
    onSubmit?.(written.current);
    editor.commands.clearContent(true);
  };
  const busy = agentState !== undefined && agentState !== "idle";
  keys.current = {
    submit,
    stop: () => {
      if (!busy || !onStop) return false;
      onStop();
      return true;
    },
    placeholder,
  };

  // the parent set a new value: clearing after a send, or a queued prompt taken back to edit
  useEffect(() => {
    if (value === undefined || value === written.current) return;
    written.current = value;
    setText(value);
    editor.commands.setContent(toDocument(value, mentions, editor.schema), { emitUpdate: false });
  }, [editor, value, mentions]);

  // with no text, a busy agent can only be stopped; with text, the button sends or queues
  const stops = !hasText && busy && onStop;
  const queues = hasText && agentState === "working";
  const button = stops ? (
    <IconButton
      icon={Stop}
      label="Stop"
      keys="Esc"
      size="lg"
      variant="secondary"
      onClick={onStop}
    />
  ) : (
    <IconButton
      icon={queues ? AddToQueue : Send}
      label={queues ? "Add to queue" : "Send"}
      size="lg"
      variant={hasText ? "default" : "secondary"}
      disabled={!hasText}
      type="submit"
    />
  );

  return (
    <div data-slot="prompt-composer" data-variant={variant} className={styles.root}>
      {typing !== undefined && (
        <p role="status" className={styles.typing}>
          {typing}
        </p>
      )}
      <form
        ref={form}
        className={cn(styles.composer, className)}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        {...props}
      >
        {typed !== undefined && active !== undefined && (
          <div
            className={styles.menu}
            style={{
              // over the caret, and never past the composer's end
              left: `clamp(0px, ${Math.round((typed.left ?? 0) - (form.current?.getBoundingClientRect().left ?? 0))}px, max(0px, 100% - 340px))`,
            }}
          >
            <MentionMenu
              id={menuId}
              label={typed.trigger === "@" ? "Mention" : "Commands"}
              lines={typed.trigger === "@" ? "two" : "one"}
              groups={groups}
              active={active.id}
              onActiveChange={setHighlighted}
              onPick={pick}
            />
          </div>
        )}
        {queue}
        {above !== undefined && <div className={styles.above}>{above}</div>}
        <EditorContent innerRef={content} editor={editor} className={styles.editor} />
        <div className={styles.bar}>
          <div className={styles.start}>{start}</div>
          {note !== undefined && <span className={styles.note}>{note}</span>}
          <span className={cn(styles.submit, stops && styles.stops)}>{button}</span>
        </div>
      </form>
      {below !== undefined && <div className={styles.below}>{below}</div>}
    </div>
  );
}

export interface PromptComposerTrayProps extends ComponentProps<"div"> {
  /** where the session will work: a `ProjectPicker`, then a `BranchPicker` */
  where: ReactNode;
}

/** The `muted` tray under the Home composer, with the project and branch pickers on it. */
export function PromptComposerTray({
  where,
  className,
  children,
  ...props
}: PromptComposerTrayProps) {
  return (
    <div data-slot="prompt-composer-tray" className={cn(styles.tray, className)} {...props}>
      {children}
      <div className={styles.where}>{where}</div>
    </div>
  );
}

/**
 * Put it round the message box on Home and round the one in a session: when a session starts
 * from Home, the box goes from the middle of the page to the bottom, because it is the same box.
 * The change of screen has to be inside React's `startTransition`. One on a screen at most.
 */
export function PromptComposerTravel({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="atelier-message-box" default="none" share="auto">
      {children}
    </ViewTransition>
  );
}

export interface PromptComposerPillProps extends Omit<ComponentProps<"span">, "children"> {
  children: ReactNode;
  /** takes the pill off. Without it the pill only says something */
  onRemove?: () => void;
  /** the remove button's name: "Remove Maya's suggestion" */
  removeLabel?: string;
}

/**
 * A small label inside the composer: "Maya's suggestion" above the input while the owner sends
 * it on, or who will see an answer ("Everyone here", "Only me") beside Send.
 */
export function PromptComposerPill({
  children,
  onRemove,
  removeLabel = "Remove",
  className,
  ...props
}: PromptComposerPillProps) {
  return (
    <span data-slot="prompt-composer-pill" className={cn(styles.pill, className)} {...props}>
      {children}
      {onRemove && (
        <button
          type="button"
          aria-label={removeLabel}
          className={styles.pillRemove}
          onClick={onRemove}
        >
          <Icon icon={Close} size={12} />
        </button>
      )}
    </span>
  );
}
