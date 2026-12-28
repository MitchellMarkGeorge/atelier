import type { JSONContent } from "@tiptap/core";

/**
 * The composer's value is a plain Markdown string: it is what is sent, queued and stored. The
 * editor's document is only how that string is typed and shown. A line is a paragraph, a fenced
 * block is a code block, `text between backticks` is code, and `@name` is a chip when the name
 * is one the composer was given. Nothing else is read as Markdown, so `*` and `_` stay as typed.
 */

const FENCE = "```";
const OPENING_FENCE = /^```([\w+#.-]*)\s*$/;

const escapeForPattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function inline(line: string, mentions: readonly string[]): JSONContent[] {
  // longest first, so "Maya Chen" wins over "Maya"
  const names = mentions
    .toSorted((a, b) => b.length - a.length)
    .map(escapeForPattern)
    .join("|");
  const pattern = new RegExp(
    names === "" ? "`([^`]+)`" : `\`([^\`]+)\`|@(${names})(?![\\w-])`,
    "g",
  );
  const nodes: JSONContent[] = [];
  let at = 0;
  for (const match of line.matchAll(pattern)) {
    if (match.index > at) nodes.push({ type: "text", text: line.slice(at, match.index) });
    const [whole, code, name] = match;
    if (code !== undefined) nodes.push({ type: "text", text: code, marks: [{ type: "code" }] });
    else if (name !== undefined) nodes.push({ type: "mention", attrs: { label: name } });
    at = match.index + whole.length;
  }
  if (at < line.length) nodes.push({ type: "text", text: line.slice(at) });
  return nodes;
}

/** The string as the editor's document. */
export function toDocument(text: string, mentions: readonly string[] = []): JSONContent {
  const lines = text.split("\n");
  const content: JSONContent[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const fence = OPENING_FENCE.exec(line);
    const close = fence ? lines.indexOf(FENCE, index + 1) : -1;
    if (fence && close !== -1) {
      const code = lines.slice(index + 1, close).join("\n");
      content.push({
        type: "codeBlock",
        attrs: { language: fence[1] === "" ? null : fence[1] },
        ...(code === "" ? {} : { content: [{ type: "text", text: code }] }),
      });
      index = close;
    } else {
      const nodes = inline(line, mentions);
      content.push({ type: "paragraph", ...(nodes.length === 0 ? {} : { content: nodes }) });
    }
  }
  return { type: "doc", content };
}

function inlineText(node: JSONContent): string {
  if (node.type === "mention") return `@${String(node.attrs?.label ?? "")}`;
  const text = node.text ?? "";
  return node.marks?.some((mark) => mark.type === "code") ? `\`${text}\`` : text;
}

/** The editor's document as the string that is sent. */
export function toText(document: JSONContent): string {
  return (document.content ?? [])
    .map((block) => {
      const text = (block.content ?? []).map(inlineText).join("");
      if (block.type !== "codeBlock") return text;
      const language = typeof block.attrs?.language === "string" ? block.attrs.language : "";
      return `${FENCE}${language}\n${text}\n${FENCE}`;
    })
    .join("\n");
}
