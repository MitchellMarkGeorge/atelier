/**
 * Markdown that is still arriving may end inside a code fence. That part is held back and shown
 * as plain text until the fence closes, so half a code block never flickers into a full one.
 */
export function splitOpenFence(source: string): { markdown: string; pending: string } {
  let open: { marker: string; index: number } | undefined;
  let offset = 0;
  for (const line of source.split("\n")) {
    const fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence !== undefined) {
      if (!open) open = { marker: fence, index: offset };
      else if (
        fence.startsWith(open.marker.charAt(0)) &&
        fence.length >= open.marker.length &&
        line.trim() === fence
      ) {
        open = undefined;
      }
    }
    offset += line.length + 1;
  }
  if (!open) return { markdown: source, pending: "" };
  return { markdown: source.slice(0, open.index), pending: source.slice(open.index) };
}
