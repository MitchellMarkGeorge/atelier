import { Extension, type Editor, type Range } from "@tiptap/core";
import { Placeholder, UndoRedo } from "@tiptap/extensions";
import { Fragment, Slice, type ResolvedPos } from "@tiptap/pm/model";
import { PluginKey } from "@tiptap/pm/state";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { Suggestion } from "@tiptap/suggestion";
import { MentionNode, documentExtensions } from "./document.ts";
import { MentionView } from "./MentionView.tsx";
import { toDocument } from "./markdown.ts";
import styles from "./PromptComposer.module.css";

/** What the keys do. Read through a ref, so the editor is made once. */
export interface ComposerKeys {
  submit: () => void;
  /** true when it stopped the agent, so Esc is not passed on */
  stop: () => boolean;
  placeholder: string;
}

/** `@` brings someone or something into the message. `/`, at the start of a line, runs a command. */
export type MenuTrigger = "@" | "/";
const TRIGGERS: readonly MenuTrigger[] = ["@", "/"];

/** What is being typed after an `@` or a `/`. */
export interface MenuQuery {
  trigger: MenuTrigger;
  query: string;
  /** from the trigger to the caret, which choosing a row replaces */
  range: Range;
  /** where the trigger is on the screen */
  left: number | undefined;
}

/** The menu's side of the editor. Read through a ref, as the keys are. */
export interface ComposerMenu {
  has: (trigger: MenuTrigger) => boolean;
  /** rows are showing, so Enter, Tab, Esc and the arrows are the menu's */
  open: () => boolean;
  change: (query: MenuQuery | undefined) => void;
  /** true when the menu used the key */
  key: (event: KeyboardEvent) => boolean;
}

const FENCE_LINE = /^```([\w+#.-]*)$/;
const inCodeBlock = (editor: Editor) =>
  editor.state.selection.$from.parent.type.name === "codeBlock";
const inList = (editor: Editor) => editor.isActive("listItem");

/**
 * Pasted text is read as the same Markdown as the value, so a pasted list or code block arrives
 * as one and its lines keep their breaks. Inside a code block it stays plain text.
 */
export function pastedText(text: string, mentions: readonly string[], context: ResolvedPos): Slice {
  const { schema } = context.doc.type;
  if (context.parent.type.spec.code) {
    return new Slice(text === "" ? Fragment.empty : Fragment.from(schema.text(text)), 0, 0);
  }
  return Slice.maxOpen(toDocument(text, mentions, schema).content);
}

/** A line that is only a fence becomes a code block when Enter is pressed on it. */
function openCodeBlock(editor: Editor): boolean {
  const { $from, empty } = editor.state.selection;
  const fence = FENCE_LINE.exec($from.parent.textContent);
  if (!empty || $from.parent.type.name !== "paragraph" || !fence) return false;
  return editor
    .chain()
    .deleteRange({ from: $from.start(), to: $from.end() })
    .setCodeBlock(fence[1] ? { language: fence[1] } : undefined)
    .run();
}

/**
 * The composer's editor: lines of text, code between backticks, fenced code blocks, lists, links
 * and mention chips. Enter sends and Shift+Enter adds a line. In a list Enter adds an item, and
 * on an empty item it leaves the list. In a code block Enter adds a line, as it does in an
 * editor. Mod+Enter sends from anywhere.
 */
export function composerExtensions(
  keys: { readonly current: ComposerKeys },
  menu: { readonly current: ComposerMenu },
) {
  return [
    ...documentExtensions.map((extension) =>
      // in the editor a mention is drawn by the shared component, not by a copy of its styles
      extension.name === MentionNode.name
        ? MentionNode.extend({
            addNodeView() {
              return ReactNodeViewRenderer(MentionView, { as: "span" });
            },
          })
        : extension,
    ),
    UndoRedo,
    Placeholder.configure({
      placeholder: () => keys.current.placeholder,
      emptyEditorClass: styles.empty ?? "",
    }),
    Extension.create({
      name: "composerKeys",
      priority: 1000,
      addKeyboardShortcuts() {
        return {
          Enter: ({ editor }) => {
            // Enter also accepts a word from an input method
            if (menu.current.open()) return false;
            if (editor.view.composing || inCodeBlock(editor) || inList(editor)) return false;
            if (!openCodeBlock(editor)) keys.current.submit();
            return true;
          },
          "Mod-Enter": () => {
            keys.current.submit();
            return true;
          },
          // a hard break would leave the block, so a line in code is added by hand
          "Shift-Enter": ({ editor }) =>
            inCodeBlock(editor) ? editor.commands.newlineInCode() : false,
          // with a menu open, Esc closes that and leaves the agent working
          Escape: () => !menu.current.open() && keys.current.stop(),
        };
      },
    }),
    Extension.create({
      name: "composerMenus",
      // before the keys of lists and lines
      priority: 900,
      addProseMirrorPlugins() {
        return TRIGGERS.map((trigger) => {
          const change = (props: {
            query: string;
            range: Range;
            clientRect?: (() => DOMRect | null) | null;
          }) =>
            menu.current.change({
              trigger,
              query: props.query,
              range: props.range,
              left: props.clientRect?.()?.left,
            });
          return Suggestion({
            editor: this.editor,
            char: trigger,
            pluginKey: new PluginKey(`composerMenu${trigger}`),
            startOfLine: trigger === "/",
            // an address has an `@` of its own: "@priya@acme.example"
            allowToIncludeChar: trigger === "@",
            allow: ({ state }) =>
              menu.current.has(trigger) && !state.selection.$from.parent.type.spec.code,
            render: () => {
              return {
                onStart: change,
                onUpdate: change,
                onExit: () => menu.current.change(undefined),
                onKeyDown: ({ event }) => menu.current.key(event),
              };
            },
          });
        });
      },
    }),
  ];
}
