import { registerCustomCSSVariableTheme } from "@pierre/diffs";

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
