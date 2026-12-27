import { createHighlighterCore, type GrammarState, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

/**
 * A run of code that is drawn one way. Syntax colour is limited to two: one for keywords and
 * one for strings. A comment is quieter, and everything else is plain ink.
 */
export interface CodeToken {
  text: string;
  kind?: "keyword" | "string" | "comment";
}

// Add the languages you need. Each one loads the first time it is used.
const languages = {
  bash: () => import("shiki/langs/shellscript.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
};
type Language = keyof typeof languages;

const aliases: Record<string, Language> = {
  js: "javascript",
  md: "markdown",
  py: "python",
  sh: "bash",
  shell: "bash",
  shellscript: "bash",
  ts: "typescript",
  yml: "yaml",
  zsh: "bash",
};

// The theme only sorts tokens into four kinds. Its colours are never drawn: they are markers
// that `kindOf` reads back, and the stylesheet decides how each kind looks.
const INK = "#000001";
const KEYWORD = "#000002";
const COMMENT = "#000003";
const STRING = "#000004";
const THEME = "atelier";

let highlighter: Promise<HighlighterCore> | undefined;

function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [
      {
        name: THEME,
        type: "light",
        colors: { "editor.foreground": INK, "editor.background": "#ffffff" },
        tokenColors: [
          { scope: ["keyword", "storage"], settings: { foreground: KEYWORD } },
          // operators and arrows are punctuation to a reader, not words
          {
            scope: ["keyword.operator", "storage.type.function.arrow"],
            settings: { foreground: INK },
          },
          {
            scope: [
              "keyword.operator.new",
              "keyword.operator.expression",
              "keyword.operator.logical.python",
              "keyword.operator.word",
            ],
            settings: { foreground: KEYWORD },
          },
          { scope: ["string", "punctuation.definition.string"], settings: { foreground: STRING } },
          {
            scope: ["comment", "punctuation.definition.comment"],
            settings: { foreground: COMMENT },
          },
        ],
      },
    ],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return highlighter;
}

function isLanguage(name: string): name is Language {
  return name in languages;
}

function getLanguage(language: string): Language | undefined {
  const name = language.toLowerCase();
  return isLanguage(name) ? name : aliases[name];
}

function kindOf(color: string | undefined): CodeToken["kind"] {
  const marker = color?.toLowerCase();
  if (marker === KEYWORD) return "keyword";
  if (marker === COMMENT) return "comment";
  if (marker === STRING) return "string";
  return undefined;
}

export interface Highlighter {
  /**
   * Sorts code into lines of tokens, and returns the grammar state after the last line. Pass
   * that state back to carry on where the code left off.
   */
  highlight(code: string, state?: GrammarState): { lines: CodeToken[][]; state?: GrammarState };
}

/** Loads a language and returns a highlighter for it, or undefined for one that is not listed. */
export async function loadHighlighter(language: string): Promise<Highlighter | undefined> {
  const lang = getLanguage(language);
  if (lang === undefined) return undefined;

  const shiki = await getHighlighter();
  if (!shiki.getLoadedLanguages().includes(lang)) {
    await shiki.loadLanguage(languages[lang]);
  }

  return {
    highlight(code, state) {
      const { tokens } = shiki.codeToTokens(code, {
        lang,
        theme: THEME,
        ...(state ? { grammarState: state } : {}),
      });
      const lines = tokens.map((line) => {
        // neighbours of one kind become one run
        const runs: CodeToken[] = [];
        for (const token of line) {
          const kind = kindOf(token.color);
          const last = runs.at(-1);
          if (last && last.kind === kind) last.text += token.content;
          else runs.push(kind ? { text: token.content, kind } : { text: token.content });
        }
        return runs;
      });
      const next = shiki.getLastGrammarState(tokens);
      return next ? { lines, state: next } : { lines };
    },
  };
}
