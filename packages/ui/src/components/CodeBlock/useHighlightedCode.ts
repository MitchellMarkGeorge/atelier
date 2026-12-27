import { useEffect, useMemo, useState } from "react";
import { loadHighlighter, type CodeToken, type Highlighter } from "./highlighter.ts";

/**
 * The lines of `value` as coloured tokens. Until the language has loaded, and when there is no
 * language, each line is one plain token.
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
        if (!cancelled) setLoaded({ language, highlighter: next });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [language]);

  return useMemo(() => {
    const plain = () => code.split("\n").map((text) => [{ text }]);
    if (!highlighter) return plain();
    try {
      return highlighter.highlight(code);
    } catch {
      return plain();
    }
  }, [code, highlighter]);
}
