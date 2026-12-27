import { getSharedHighlighter, type SupportedLanguages } from "@pierre/diffs";
import { CODE_THEMES } from "./theme.ts";

/**
 * A run of code in one colour. It carries the colour for each theme, and the stylesheet picks
 * the one that applies. A run with no colours is drawn in plain ink.
 */
export interface CodeToken {
  text: string;
  light?: string;
  dark?: string;
}

export interface Highlighter {
  /** Sorts code into lines of coloured tokens. */
  highlight(code: string): CodeToken[][];
}

const PREFIX = "--code-";

/**
 * Loads a language into the highlighter that `@pierre/diffs` shares with its own views. A
 * language it does not know is drawn as plain text.
 */
export async function loadHighlighter(language: string): Promise<Highlighter> {
  const themes = [CODE_THEMES.light, CODE_THEMES.dark];
  // any name may be asked for: one the package does not know fails, and falls back to text
  const load = async (lang: SupportedLanguages) => ({
    lang,
    shared: await getSharedHighlighter({ themes, langs: [lang] }),
  });
  const { lang, shared } = await load(language).catch(() => load("text"));

  return {
    highlight(code) {
      const { tokens } = shared.codeToTokens(code, {
        lang,
        themes: CODE_THEMES,
        defaultColor: false,
        cssVariablePrefix: PREFIX,
      });
      return tokens.map((line) =>
        line.map((token) => {
          const light = token.htmlStyle?.[`${PREFIX}light`];
          const dark = token.htmlStyle?.[`${PREFIX}dark`];
          return {
            text: token.content,
            ...(light === undefined ? {} : { light }),
            ...(dark === undefined ? {} : { dark }),
          };
        }),
      );
    },
  };
}
