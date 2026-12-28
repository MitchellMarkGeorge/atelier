import { useMemo, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "../../lib/cn.ts";
import { CodeSnippet } from "../CodeBlock/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check } from "../Icon/icons.ts";
import { Citation, type SourceData } from "../Sources/index.ts";
import { CITATION, rehypeCaret, remarkCitations, remarkOneHeadingLevel } from "./plugins.ts";
import { StreamCaret } from "./StreamCaret.tsx";
import { splitOpenFence } from "./streaming.ts";
import styles from "./Markdown.module.css";

export interface MarkdownProps extends Omit<ComponentProps<"div">, "children"> {
  /** the Markdown, as far as it has arrived */
  children: string;
  /** more is still arriving: a caret follows the last character */
  streaming?: boolean;
  /**
   * Where a file path leads, for a path the runner knows; undefined for anything else. A path
   * in inline code or in a link then opens that file.
   */
  resolvePath?: (path: string) => string | undefined;
  /** opens the file in the output pane, in place of following the link */
  onOpenPath?: (path: string) => void;
  /** the evidence the text cites as "[1]", "[2]" */
  sources?: readonly SourceData[];
  onOpenSource?: (source: SourceData) => void;
  /** the session's own preview origin. Images from anywhere else are not shown */
  imageOrigin?: string;
}

function hostOf(href: string): string | undefined {
  try {
    return new URL(href).host;
  } catch {
    return undefined;
  }
}

/**
 * The agent's Markdown, including while it streams: agent messages, summaries, comments.
 * People's prompts are plain text, not Markdown. Headings stop at one level, links are
 * underlined in the same ink, block code is a CodeBlock, and raw HTML is never rendered.
 */
export function Markdown({
  children,
  streaming = false,
  resolvePath,
  onOpenPath,
  sources,
  onOpenSource,
  imageOrigin,
  className,
  ...props
}: MarkdownProps) {
  const { markdown, pending } = streaming
    ? splitOpenFence(children)
    : { markdown: children, pending: "" };
  const caretInMarkdown = streaming && pending === "";

  const remarkPlugins = useMemo(() => {
    const numbers = new Set(sources?.map((source) => source.number));
    return [remarkGfm, remarkOneHeadingLevel, remarkCitations(numbers)];
  }, [sources]);
  const rehypePlugins = useMemo(() => (caretInMarkdown ? [rehypeCaret] : []), [caretInMarkdown]);

  const components = useMemo((): Components => {
    const openPath = (path: string) => (event: MouseEvent) => {
      if (!onOpenPath) return;
      event.preventDefault();
      onOpenPath(path);
    };
    const heading = ({ children: content }: { children?: ReactNode }) => (
      // under the session's title, which is the page's first level
      <h2 className={styles.heading}>{content}</h2>
    );
    return {
      h1: heading,
      h2: heading,
      h3: heading,
      h4: heading,
      h5: heading,
      h6: heading,
      a({ href = "", children: content }) {
        if (href.startsWith(CITATION)) {
          const number = Number(href.slice(CITATION.length));
          const source = sources?.find((candidate) => candidate.number === number);
          if (source) {
            return <Citation source={source} {...(onOpenSource ? { onOpen: onOpenSource } : {})} />;
          }
        }
        if (/^https?:\/\//i.test(href)) {
          // an outside link says where it goes
          const host = hostOf(href);
          const named = typeof content === "string" && host !== undefined && content.includes(host);
          return (
            <a href={href} target="_blank" rel="noreferrer">
              {content}
              {host !== undefined && !named && <span className={styles.host}> ({host})</span>}
            </a>
          );
        }
        if (href.startsWith("#")) return <a href={href}>{content}</a>;
        const file = resolvePath?.(href);
        if (file === undefined) return content;
        return (
          <a href={file} onClick={openPath(href)}>
            {content}
          </a>
        );
      },
      code({ children: content }) {
        const code = <code className={styles.code}>{content}</code>;
        const file = typeof content === "string" ? resolvePath?.(content) : undefined;
        if (file === undefined || typeof content !== "string") return code;
        return (
          <a href={file} onClick={openPath(content)}>
            {code}
          </a>
        );
      },
      pre({ node }) {
        const code = node?.children.find((child) => child.type === "element");
        if (code?.type !== "element") return null;
        const classes = code.properties["className"];
        const language = Array.isArray(classes)
          ? classes
              .map(String)
              .find((name) => name.startsWith("language-"))
              ?.slice("language-".length)
          : undefined;
        // what follows the language on the fence's first line names the file
        const data: object = code.data ?? {};
        const path = "meta" in data && typeof data.meta === "string" ? data.meta : undefined;
        const text = code.children
          .map((child) => (child.type === "text" ? child.value : ""))
          .join("");
        return (
          <CodeSnippet
            code={text}
            {...(language === undefined ? {} : { language })}
            {...(path === undefined ? {} : { path })}
          />
        );
      },
      img({ src, alt }) {
        const allowed =
          typeof src === "string" &&
          imageOrigin !== undefined &&
          URL.parse(src, imageOrigin)?.origin === imageOrigin;
        if (allowed) return <img src={src} alt={alt ?? ""} className={styles.image} />;
        return <span className={styles.blocked}>Image not shown{alt ? `: ${alt}` : ""}</span>;
      },
      table({ children: content }) {
        return (
          // a wide table scrolls sideways, so the keyboard must be able to reach it
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          <div role="region" aria-label="Table" tabIndex={0} className={styles.tableScroll}>
            <table>{content}</table>
          </div>
        );
      },
      // a task list's boxes are read as words: they cannot be ticked here
      input({ checked }) {
        return (
          <span className={styles.task} data-checked={checked || undefined}>
            {checked && <Icon icon={Check} size={12} />}
            <span className={styles.srOnly}>{checked ? "Done: " : "To do: "}</span>
          </span>
        );
      },
      span(spanProps) {
        if ("data-caret" in spanProps) return <StreamCaret />;
        return <span>{spanProps.children}</span>;
      },
    };
  }, [imageOrigin, onOpenPath, onOpenSource, resolvePath, sources]);

  return (
    <div
      data-slot="markdown"
      data-streaming={streaming || undefined}
      className={cn(styles.prose, className)}
      {...props}
    >
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
      {pending !== "" && (
        <p className={styles.pending}>
          {pending}
          <StreamCaret />
        </p>
      )}
    </div>
  );
}
