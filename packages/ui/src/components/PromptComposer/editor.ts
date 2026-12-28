import { Extension, Node, mergeAttributes, type Editor } from "@tiptap/core";
import { Code } from "@tiptap/extension-code";
import { CodeBlock } from "@tiptap/extension-code-block";
import { Document } from "@tiptap/extension-document";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import { Placeholder, UndoRedo } from "@tiptap/extensions";
import styles from "./PromptComposer.module.css";

/** What the keys do. Read through a ref, so the editor is made once. */
export interface ComposerKeys {
  submit: () => void;
  /** true when it stopped the agent, so Esc is not passed on */
  stop: () => boolean;
  placeholder: string;
}

/** A person, an agent or a file named with `@`: one chip that is typed over and deleted whole. */
const Mention = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addAttributes() {
    return {
      label: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-label") ?? "",
        renderHTML: (attributes) => ({ "data-label": String(attributes.label) }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-slot="mention"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { "data-slot": "mention", class: styles.mention }),
      `@${String(node.attrs.label)}`,
    ];
  },
  renderText({ node }) {
    return `@${String(node.attrs.label)}`;
  },
});

const FENCE_LINE = /^```([\w+#.-]*)$/;
const inCodeBlock = (editor: Editor) =>
  editor.state.selection.$from.parent.type.name === "codeBlock";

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
 * The composer's editor: lines of text, code between backticks, fenced code blocks and mention
 * chips. Enter sends and Shift+Enter adds a line. Inside a code block Enter adds a line, as it
 * does in an editor, and Mod+Enter sends.
 */
export function composerExtensions(keys: { readonly current: ComposerKeys }) {
  return [
    Document,
    Paragraph,
    Text,
    Code,
    CodeBlock,
    Mention,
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
            if (editor.view.composing || inCodeBlock(editor)) return false;
            if (!openCodeBlock(editor)) keys.current.submit();
            return true;
          },
          "Mod-Enter": () => {
            keys.current.submit();
            return true;
          },
          "Shift-Enter": ({ editor }) =>
            inCodeBlock(editor) ? editor.commands.newlineInCode() : editor.commands.splitBlock(),
          Escape: () => keys.current.stop(),
        };
      },
    }),
  ];
}
