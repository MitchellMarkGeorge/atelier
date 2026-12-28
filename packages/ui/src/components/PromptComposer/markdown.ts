import MarkdownIt from "markdown-it";
import type { Mark, Node, Schema } from "@tiptap/pm/model";
import { MarkdownParser, MarkdownSerializer } from "prosemirror-markdown";
import { documentSchema } from "./document.ts";

/**
 * The composer's value is a plain Markdown string: it is what is sent, queued and stored. The
 * editor's document is only how that string is typed and shown. `prosemirror-markdown` converts
 * between the two, set up to read only what the composer can hold (code, code blocks, lists,
 * links and `@name` for a name it was given) and to write text exactly as typed, with nothing
 * escaped: `*`, `_`, `<` and `&` reach the agent as they are.
 */

const isWordCharacter = (character: string | undefined) =>
  character !== undefined && /[\w-]/.test(character);

function tokenizer(mentions: readonly string[]) {
  const markdown = new MarkdownIt("zero", { linkify: true }).enable([
    "fence",
    "list",
    "backticks",
    "link",
    "linkify",
  ]);
  // only whole addresses are links, so "example.com" is not rewritten with a scheme
  markdown.linkify.set({ fuzzyLink: false, fuzzyEmail: false });

  // a line break is kept as it is, with the spaces around it: markdown-it's own rule trims them
  markdown.inline.ruler.at("newline", (state, silent) => {
    if (state.src[state.pos] !== "\n") return false;
    if (!silent) state.push("softbreak", "br", 0);
    state.pos += 1;
    return true;
  });

  // longest first, so "Maya Chen" wins over "Maya"
  const names = mentions.toSorted((a, b) => b.length - a.length);
  markdown.inline.ruler.before("backticks", "mention", (state, silent) => {
    if (state.src[state.pos] !== "@" || isWordCharacter(state.src[state.pos - 1])) return false;
    const name = names.find(
      (candidate) =>
        state.src.startsWith(candidate, state.pos + 1) &&
        !isWordCharacter(state.src[state.pos + 1 + candidate.length]),
    );
    if (name === undefined) return false;
    if (!silent) state.push("mention", "", 0).content = name;
    state.pos += 1 + name.length;
    return true;
  });
  return markdown;
}

function parser(schema: Schema, mentions: readonly string[]) {
  return new MarkdownParser(schema, tokenizer(mentions), {
    paragraph: { block: "paragraph" },
    bullet_list: { block: "bulletList" },
    ordered_list: {
      block: "orderedList",
      getAttrs: (token) => ({ start: Number(token.attrGet("start") ?? 1) }),
    },
    list_item: { block: "listItem" },
    fence: {
      block: "codeBlock",
      getAttrs: (token) => ({ language: token.info.trim() === "" ? null : token.info.trim() }),
      noCloseToken: true,
    },
    softbreak: { node: "hardBreak" },
    mention: { node: "mention", getAttrs: (token) => ({ label: token.content }) },
    code_inline: { mark: "code", noCloseToken: true },
    link: { mark: "link", getAttrs: (token) => ({ href: token.attrGet("href") }) },
  });
}

/** A link whose text is its own address is written as the bare address. */
function isBareAddress(mark: Mark, parent: Node, index: number): boolean {
  const text = parent.maybeChild(index)?.text;
  const href = String(mark.attrs.href);
  return text === href || `mailto:${text}` === href;
}

const serializer = new MarkdownSerializer(
  {
    paragraph(state, node) {
      state.renderInline(node);
      state.closeBlock(node);
    },
    bulletList(state, node) {
      state.renderList(node, "  ", () => "- ");
    },
    orderedList(state, node) {
      const start = Number(node.attrs.start ?? 1);
      const width = String(start + node.childCount - 1).length;
      state.renderList(node, " ".repeat(width + 2), (index) => `${start + index}. `);
    },
    listItem(state, node) {
      state.renderContent(node);
    },
    codeBlock(state, node) {
      const language = typeof node.attrs.language === "string" ? node.attrs.language : "";
      state.write(`\`\`\`${language}\n`);
      state.text(node.textContent, false);
      state.ensureNewLine();
      state.write("```");
      state.closeBlock(node);
    },
    hardBreak(state) {
      state.write("\n");
    },
    mention(state, node) {
      state.text(`@${String(node.attrs.label)}`, false);
    },
    text(state, node) {
      // never escaped: the string is what the person typed
      state.text(node.text ?? "", false);
    },
  },
  {
    code: { open: "`", close: "`", escape: false },
    link: {
      open: (_state, mark, parent, index) => (isBareAddress(mark, parent, index) ? "" : "["),
      close: (_state, mark, parent, index) =>
        isBareAddress(mark, parent, index - 1) ? "" : `](${String(mark.attrs.href)})`,
      mixable: true,
    },
  },
);

/** The string as the editor's document, in the editor's own schema when it is given. */
export function toDocument(
  text: string,
  mentions: readonly string[] = [],
  schema: Schema = documentSchema,
): Node {
  return parser(schema, mentions).parse(text);
}

/** The editor's document as the string that is sent. */
export function toText(document: Node): string {
  return serializer.serialize(document, { tightLists: true });
}
