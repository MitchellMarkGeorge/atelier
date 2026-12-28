import styles from "./Markdown.module.css";

/**
 * The block caret after the last character of text that is still arriving, in `agent`. It is
 * decoration: nothing announces it.
 */
export function StreamCaret() {
  return <span data-slot="stream-caret" aria-hidden className={styles.caret} />;
}
