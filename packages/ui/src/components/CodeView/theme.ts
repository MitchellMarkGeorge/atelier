import {
  getSharedHighlighter,
  registerCustomCSSVariableTheme,
  registerCustomTheme,
} from "@pierre/diffs";
import type { ThemeType } from "../../lib/theme.ts";

/**
 * The one syntax theme, for every view that shows code. Its colours are not in the theme:
 * each kind of token points at a `--code-*` token in `tokens.css`, so light and dark, and any
 * change of palette, happen in the stylesheet like every other colour.
 */
export const CODE_THEME = "atelier";

registerCustomCSSVariableTheme(CODE_THEME, {
  foreground: "var(--foreground)",
  background: "transparent",
  "token-keyword": "var(--code-keyword)",
  "token-string": "var(--code-string)",
  "token-string-expression": "var(--code-string)",
  "token-link": "var(--code-string)",
  "token-function": "var(--code-function)",
  "token-constant": "var(--code-constant)",
  "token-comment": "var(--code-comment)",
  "token-punctuation": "var(--code-punctuation)",
  "token-parameter": "var(--foreground)",
});

/** What a colour in the stylesheet comes to now, as the `#rrggbbaa` that a syntax theme needs. */
function createReader(): (colour: string) => string {
  const probe = document.createElement("span");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return (colour) => {
    if (!context) return "#808080ff";
    probe.style.color = colour;
    document.body.append(probe);
    context.fillStyle = getComputedStyle(probe).color;
    probe.remove();
    context.clearRect(0, 0, 1, 1);
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
    return `#${[red, green, blue, alpha].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  };
}

for (const type of ["light", "dark"] as const) {
  // read when it is first used, which is while that theme is the one on the page
  registerCustomTheme(editorTheme(type), async () => {
    const read = createReader();
    const highlighter = await getSharedHighlighter({ themes: [CODE_THEME], langs: [] });
    const { settings = [], colorReplacements = {} } =
      highlighter.getTheme(CODE_THEME).textmate ?? {};
    // the library gives each variable a number that looks like a colour, and swaps it back when
    // it draws. Here it is swapped for what the variable comes to
    const real = (stand: string) => read(colorReplacements[stand.toLowerCase()] ?? stand);
    return {
      name: editorTheme(type),
      type,
      colors: {
        "editor.foreground": read("var(--foreground)"),
        "editor.background": read("var(--background)"),
        "editor.selectionBackground": read("color-mix(in oklab, var(--primary) 30%, transparent)"),
        // the caret says which line it is on, so the line has no box around it
        "editor.lineHighlightBorder": "transparent",
      },
      settings: settings.map((rule) => ({
        ...rule,
        settings: {
          ...rule.settings,
          ...(rule.settings.foreground === undefined
            ? {}
            : { foreground: real(rule.settings.foreground) }),
          ...(rule.settings.background === undefined ? {} : { background: "#00000000" }),
        },
      })),
    };
  });
}

/**
 * The same theme for code that can be edited. The library's editor cannot follow colours that
 * are variables, so these are what the tokens come to in each theme.
 */
export function editorTheme(type: ThemeType): string {
  return `${CODE_THEME}-editor-${type}`;
}
