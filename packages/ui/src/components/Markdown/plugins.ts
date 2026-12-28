// Small tree transforms for the Markdown renderer. The trees are remark's and rehype's; only
// the fields read here are typed.

interface MarkdownNode {
  type: string;
  depth?: number;
  value?: string;
  url?: string;
  children?: MarkdownNode[];
}

interface HtmlNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HtmlNode[];
}

function walk(node: MarkdownNode, visit: (node: MarkdownNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

/**
 * Headings stop at one level. The shallowest level a message uses is its heading; anything
 * deeper becomes a bold paragraph.
 */
export function remarkOneHeadingLevel() {
  return (tree: MarkdownNode): void => {
    let top = Number.POSITIVE_INFINITY;
    walk(tree, (node) => {
      if (node.type === "heading" && node.depth !== undefined) top = Math.min(top, node.depth);
    });
    walk(tree, (node) => {
      if (node.type !== "heading") return;
      if (node.depth === top) {
        node.depth = 3;
        return;
      }
      node.type = "paragraph";
      node.children = [{ type: "strong", children: node.children ?? [] }];
      delete node.depth;
    });
  };
}

/** The address a citation's link carries, so the renderer can tell it from any other link. */
export const CITATION = "#citation-";

function cite(node: MarkdownNode, numbers: ReadonlySet<number>): void {
  // text inside a link stays as it is: a link cannot hold another
  if (!node.children || node.type === "link" || node.type === "linkReference") return;
  node.children = node.children.flatMap((child) => {
    if (child.type !== "text" || child.value === undefined) {
      cite(child, numbers);
      return [child];
    }
    // split keeps the captured number at every odd place
    return child.value.split(/\[(\d+)\]/).flatMap((part, index): MarkdownNode[] => {
      if (index % 2 === 0) return part === "" ? [] : [{ type: "text", value: part }];
      if (!numbers.has(Number(part))) return [{ type: "text", value: `[${part}]` }];
      return [
        { type: "link", url: `${CITATION}${part}`, children: [{ type: "text", value: part }] },
      ];
    });
  });
}

/** Turns "[1]" in the text into a citation, where there is a source with that number. */
export function remarkCitations(numbers: ReadonlySet<number>) {
  return () =>
    (tree: MarkdownNode): void =>
      cite(tree, numbers);
}

/** Elements the caret goes after, not inside. */
const CLOSED = new Set(["pre", "br", "img", "hr", "input"]);

/** Puts a caret after the last character of the last block, while the text is arriving. */
export function rehypeCaret() {
  return (tree: HtmlNode): void => {
    let parent = tree;
    for (;;) {
      const last = parent.children?.findLast(
        (child) =>
          child.type === "element" || (child.type === "text" && child.value?.trim() !== ""),
      );
      if (last?.type !== "element" || CLOSED.has(last.tagName ?? "")) break;
      parent = last;
    }
    parent.children ??= [];
    parent.children.push({
      type: "element",
      tagName: "span",
      properties: { dataCaret: "" },
      children: [],
    });
  };
}
