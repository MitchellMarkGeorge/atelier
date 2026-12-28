import styles from "./CodeView.module.css";

export { CODE_THEME, editorTheme } from "./theme.ts";

/** The class that maps a `@pierre/diffs` view onto the tokens. Put it on the view. */
export const codeViewClass: string = styles.view ?? "";
