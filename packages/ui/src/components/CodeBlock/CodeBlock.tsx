import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn.ts";
import { formatNumber } from "../../lib/time.ts";
import { IconButton, type IconButtonProps } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, CodeFile, Copy, Expand, Wrap } from "../Icon/icons.ts";
import type { CodeToken } from "./highlighter.ts";
import { useHighlightedCode } from "./useHighlightedCode.ts";
import styles from "./CodeBlock.module.css";

/**
 * The frame around code or structured output: an `input` outline with a faint fill. It is
 * `radius-lg` alone and `radius-md` inside a card. Put a `CodeBlockContent` in it, with an
 * optional header before and footer after. `CodeSnippet` puts the usual ones together.
 */
export function CodeBlock({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="code-block" className={cn(styles.root, className)} {...props} />;
}

/** The 28px strip above the code: a title, then the actions. */
export function CodeBlockHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="code-block-header" className={cn(styles.header, className)} {...props} />;
}

/** What the code is: a file path, or the name of a failed test. An icon may lead it. */
export function CodeBlockTitle({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="code-block-title" className={cn(styles.title, className)} {...props} />;
}

/**
 * The buttons for the code. In a header they sit at its end. Directly in a `CodeBlock` with no
 * header they float over its top corner and show on hover or focus.
 */
export function CodeBlockActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="code-block-actions" className={cn(styles.actions, className)} {...props} />
  );
}

export interface CodeBlockCopyButtonProps extends Omit<IconButtonProps, "icon" | "label"> {
  /** what is copied. Line numbers and prompts are never part of it */
  value: string;
  /** the button's name: "Copy code", "Copy output" */
  label?: string;
}

/** Copies `value`. It shows a check and says "Copied" for two seconds. */
export function CodeBlockCopyButton({
  value,
  label = "Copy code",
  size = "sm",
  onClick,
  ...props
}: CodeBlockCopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  return (
    <>
      <IconButton
        data-slot="code-block-copy-button"
        data-copied={copied || undefined}
        icon={copied ? Check : Copy}
        label={copied ? "Copied" : label}
        size={size}
        onClick={(event) => {
          onClick?.(event);
          navigator.clipboard
            .writeText(value)
            .then(() => setCopied(true))
            .catch(() => {});
        }}
        {...props}
      />
      <span aria-live="polite" className={styles.srOnly}>
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

export interface CodeBlockContentProps extends Omit<ComponentProps<"pre">, "aria-label"> {
  /** the name of the region: the file's path, or what the output is of */
  label: string;
  /** long lines wrap; otherwise the block scrolls sideways */
  wrap?: boolean;
  /** number the lines. The numbers are drawn by the stylesheet, so they are never copied */
  lineNumbers?: boolean;
  /** the number of the first line */
  startLine?: number;
}

/**
 * The code itself, in Geist Mono. It is a named region that takes focus, so the keyboard can
 * scroll it. Its children are `CodeBlockLine`s, or plain text when the lines need no number
 * or mark.
 */
export function CodeBlockContent({
  className,
  label,
  wrap = false,
  lineNumbers = false,
  startLine = 1,
  style,
  children,
  ...props
}: CodeBlockContentProps) {
  return (
    <pre
      data-slot="code-block-content"
      data-wrap={wrap || undefined}
      data-numbered={lineNumbers || undefined}
      role="region"
      aria-label={label}
      dir="ltr"
      tabIndex={0}
      style={{ counterReset: `line ${startLine - 1}`, ...style }}
      className={cn(styles.content, className)}
      {...props}
    >
      <code data-slot="code-block-code" className={styles.code}>
        {children}
      </code>
    </pre>
  );
}

export const codeBlockLineVariants = cva(styles.line, {
  variants: {
    /** `highlighted` marks a line: a `ring` bar on its left */
    variant: { default: undefined, highlighted: styles.highlighted },
  },
  defaultVariants: { variant: "default" },
});

export type CodeBlockLineProps = ComponentProps<"span"> &
  VariantProps<typeof codeBlockLineVariants>;

/** One line of code. */
export function CodeBlockLine({
  className,
  variant = "default",
  children,
  ...props
}: CodeBlockLineProps) {
  // An empty line holds a newline, so copying a selection keeps blank lines.
  const empty =
    children === undefined ||
    children === null ||
    children === "" ||
    (Array.isArray(children) && children.length === 0);
  return (
    <span
      data-slot="code-block-line"
      data-variant={variant}
      className={codeBlockLineVariants({ variant, className })}
      {...props}
    >
      <span data-slot="code-block-line-content" className={styles.lineContent}>
        {empty ? "\n" : children}
      </span>
    </span>
  );
}

/** A line's tokens: keywords in one colour, strings in another, comments quieter. */
export function CodeBlockTokens({ tokens }: { tokens: readonly CodeToken[] }) {
  return tokens.map((token, index) =>
    token.kind ? (
      // oxlint-disable-next-line react/no-array-index-key -- tokens have no identity but their place
      <span key={index} data-token={token.kind} className={styles[token.kind]}>
        {token.text}
      </span>
    ) : (
      token.text
    ),
  );
}

/** The strip below the code: how a command ended, or a way to see the rest. */
export function CodeBlockFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="code-block-footer" className={cn(styles.footer, className)} {...props} />;
}

export interface CodeBlockMoreProps extends Omit<ComponentProps<"button">, "children"> {
  /** every line is showing */
  expanded: boolean;
  /** how many lines there are in all */
  total: number;
  children?: ReactNode;
}

/** The row under cut code that shows the rest: "Show all 86 lines". */
export function CodeBlockMore({
  className,
  expanded,
  total,
  children,
  ...props
}: CodeBlockMoreProps) {
  return (
    <button
      type="button"
      data-slot="code-block-more"
      aria-expanded={expanded}
      className={cn(styles.more, className)}
      {...props}
    >
      <span className={styles.moreChevron}>
        <Icon icon={Expand} size={14} />
      </span>
      {children ?? (expanded ? "Show fewer lines" : `Show all ${formatNumber(total)} lines`)}
    </button>
  );
}

export interface CodeSnippetProps extends Omit<ComponentProps<"div">, "children"> {
  code: string;
  /** "tsx", "json", "bash". A language that is not known is drawn plain */
  language?: string;
  /** the file the code is from. It becomes a header with wrap and copy, and names the region */
  path?: string;
  lineNumbers?: boolean;
  startLine?: number;
  /** the numbers of the lines to mark */
  marked?: readonly number[];
  /** longer code than this is cut, with a row to show it all */
  collapseAfter?: number;
  /** the region's name when there is no path */
  label?: string;
}

/**
 * Code as the thread, a step and the file viewer show it. With a `path` it has a header;
 * without one, copy shows on hover. It scrolls sideways, or wraps when toggled, and code past
 * 24 lines is cut until asked for.
 */
export function CodeSnippet({
  code,
  language,
  path,
  lineNumbers = false,
  startLine = 1,
  marked,
  collapseAfter = 24,
  label,
  ...props
}: CodeSnippetProps) {
  const [wrap, setWrap] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const lines = useHighlightedCode(code, language);
  const cut = lines.length > collapseAfter;
  const shown = cut && !expanded ? lines.slice(0, collapseAfter) : lines;
  const copy = <CodeBlockCopyButton value={code} />;

  return (
    <CodeBlock {...props}>
      {path === undefined ? (
        <CodeBlockActions>{copy}</CodeBlockActions>
      ) : (
        <CodeBlockHeader>
          <CodeBlockTitle>
            <Icon icon={CodeFile} size={14} />
            {path}
          </CodeBlockTitle>
          <CodeBlockActions>
            <IconButton
              icon={Wrap}
              label="Wrap lines"
              size="sm"
              aria-pressed={wrap}
              onClick={() => setWrap(!wrap)}
            />
            {copy}
          </CodeBlockActions>
        </CodeBlockHeader>
      )}
      <CodeBlockContent
        id={contentId}
        label={path ?? label ?? "Code"}
        wrap={wrap}
        lineNumbers={lineNumbers}
        startLine={startLine}
      >
        {shown.map((tokens, index) => (
          <CodeBlockLine
            // oxlint-disable-next-line react/no-array-index-key -- a line is its number
            key={index}
            variant={marked?.includes(startLine + index) ? "highlighted" : "default"}
          >
            <CodeBlockTokens tokens={tokens} />
          </CodeBlockLine>
        ))}
      </CodeBlockContent>
      {cut && (
        <CodeBlockMore
          expanded={expanded}
          total={lines.length}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
        />
      )}
    </CodeBlock>
  );
}
