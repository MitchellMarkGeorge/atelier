import { Node, getSchema, mergeAttributes } from "@tiptap/core";
import { Code } from "@tiptap/extension-code";
import { CodeBlock } from "@tiptap/extension-code-block";
import { Document } from "@tiptap/extension-document";
import { HardBreak } from "@tiptap/extension-hard-break";
import { Link } from "@tiptap/extension-link";
import { BulletList, ListItem, OrderedList } from "@tiptap/extension-list";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";

/** A person, an agent or a file named with `@`: one chip that is typed over and deleted whole. */
export const Mention = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addOptions() {
    return { HTMLAttributes: {} };
  },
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
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { "data-slot": "mention" }),
      `@${String(node.attrs.label)}`,
    ];
  },
  renderText({ node }) {
    return `@${String(node.attrs.label)}`;
  },
});

/**
 * What a prompt can hold: lines of text, code, code blocks, lists, links and mentions. There is
 * no bold or italic, so `*` and `_` stay as typed.
 */
export const documentExtensions = [
  Document,
  Paragraph,
  Text,
  HardBreak,
  Code,
  CodeBlock,
  BulletList,
  OrderedList,
  ListItem,
  Link.configure({
    openOnClick: false,
    // a typed address becomes a link only when it is a whole one, so the text sent is unchanged
    shouldAutoLink: (url) => /^https?:\/\//.test(url),
  }),
  Mention,
];

export const documentSchema = getSchema(documentExtensions);
