import { useEffect, useMemo, useState } from "react";
import type { GrammarState } from "shiki/core";
import { loadHighlighter, type CodeToken, type Highlighter } from "./highlighter.ts";

interface Done {
  highlighter: Highlighter | undefined;
  /** the complete lines already sorted into tokens, as text */
  text: string;
  lines: CodeToken[][];
  state?: GrammarState;
}

/**
 * The lines of `value` as tokens. Until the language has loaded, and for a language that is
 * not listed, each line is one plain token. While code streams in, only the new lines are
 * sorted, starting from the grammar state of the last one. From shadcn/ui's hook.
 */
export function useHighlightedCode(value: string, language: string | undefined): CodeToken[][] {
  // A trailing newline would draw as an extra empty line.
  const code = value.endsWith("\n") ? value.slice(0, -1) : value;
  const [loaded, setLoaded] = useState<{ language: string; highlighter: Highlighter }>();
  const highlighter = loaded && loaded.language === language ? loaded.highlighter : undefined;

  useEffect(() => {
    if (language === undefined) return undefined;
    let cancelled = false;
    loadHighlighter(language)
      .then((next) => {
        if (!cancelled && next) setLoaded({ language, highlighter: next });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [language]);

  const [done, setDone] = useState<Done>({ highlighter: undefined, text: "", lines: [] });
  let next = done;
  if (next.highlighter !== highlighter || !code.startsWith(next.text)) {
    next = { highlighter, text: "", lines: [] };
  }

  const end = code.lastIndexOf("\n") + 1;
  if (highlighter && end > next.text.length) {
    const result = highlighter.highlight(code.slice(next.text.length, end - 1), next.state);
    next = {
      highlighter,
      text: code.slice(0, end),
      lines: [...next.lines, ...result.lines],
      ...(result.state ? { state: result.state } : {}),
    };
  }
  if (next !== done) setDone(next);

  // The last line may still be being written, so it is sorted on every change.
  const tail = code.slice(end);
  return useMemo(() => {
    if (!highlighter) return code.split("\n").map((text) => [{ text }]);
    return [...next.lines, highlighter.highlight(tail, next.state).lines[0] ?? []];
  }, [code, highlighter, next, tail]);
}
