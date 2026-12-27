import type { ComponentProps, MouseEvent } from "react";
import { cn } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../Popover/index.ts";
import {
  Changes,
  Comments,
  Link,
  Tests,
  Ticket,
  Worklog,
  type IconComponent,
} from "../Icon/icons.ts";
import styles from "./Sources.module.css";

/** The kinds of evidence a session holds: a diff hunk, a step, a test, a comment, a ticket. */
export type SourceKind = "change" | "step" | "test" | "comment" | "ticket" | "link";

export interface SourceData {
  /** the number the text cites it by */
  number: number;
  kind: SourceKind;
  /** what it is: "src/cart/EmptyCart.tsx" */
  name: string;
  /** where it lives: "turn 1", "Linear", "failed" */
  where?: string;
  /** its anchor: an event, a file and line, or a URL */
  href: string;
  /** a line or two of the evidence itself, for the card a citation shows on hover */
  excerpt?: string;
}

const KIND_ICON: Record<SourceKind, IconComponent> = {
  change: Changes,
  step: Worklog,
  test: Tests,
  comment: Comments,
  ticket: Ticket,
  link: Link,
};

function open(event: MouseEvent, source: SourceData, onOpen?: (source: SourceData) => void) {
  if (!onOpen) return;
  event.preventDefault();
  onOpen(source);
}

export interface CitationProps extends Omit<ComponentProps<"a">, "href" | "children"> {
  source: SourceData;
  /** scrolls the thread or opens the output pane at the evidence, in place of following the link */
  onOpen?: (source: SourceData) => void;
}

/**
 * A small numbered pill after the sentence it supports. It is a link named by its target
 * ("Source 1: EmptyCart.tsx, turn 1"), not by the bare number. Hover or focus shows a card
 * with what the source is and where it lives; the same is in the Sources list beneath.
 */
export function Citation({ source, onOpen, className, onClick, ...props }: CitationProps) {
  return (
    <HoverCard>
      <HoverCardTrigger
        data-slot="citation"
        href={source.href}
        className={cn(styles.citation, className)}
        onClick={(event) => {
          onClick?.(event);
          open(event, source, onOpen);
        }}
        {...props}
      >
        <span className={styles.srOnly}>Source </span>
        {source.number}
        <span className={styles.srOnly}>
          : {source.name}
          {source.where !== undefined && `, ${source.where}`}
        </span>
      </HoverCardTrigger>
      <HoverCardContent className={styles.card}>
        <span className={styles.cardHead}>
          <Icon icon={KIND_ICON[source.kind]} size={14} />
          <span className={styles.cardName}>{source.name}</span>
        </span>
        {source.where !== undefined && <span className={styles.cardWhere}>{source.where}</span>}
        {source.excerpt !== undefined && <span className={styles.excerpt}>{source.excerpt}</span>}
      </HoverCardContent>
    </HoverCard>
  );
}

export interface SourcesProps extends Omit<ComponentProps<"ol">, "children"> {
  sources: readonly SourceData[];
  onOpen?: (source: SourceData) => void;
}

/**
 * The evidence behind generated text, under the numbers the text cites: an icon for the kind,
 * its name, and where it lives.
 */
export function Sources({ sources, onOpen, className, ...props }: SourcesProps) {
  return (
    <ol data-slot="sources" className={cn(styles.list, className)} {...props}>
      {sources.map((source) => (
        <li key={source.number}>
          <a
            data-slot="source"
            href={source.href}
            className={styles.item}
            onClick={(event) => open(event, source, onOpen)}
          >
            <span className={styles.number}>
              <span className={styles.srOnly}>Source </span>
              {source.number}
              <span className={styles.srOnly}>: </span>
            </span>
            <Icon icon={KIND_ICON[source.kind]} size={14} />
            <span className={styles.name}>{source.name}</span>
            {source.where !== undefined && (
              <span className={styles.where}>
                <span className={styles.srOnly}>, </span>
                {source.where}
              </span>
            )}
          </a>
        </li>
      ))}
    </ol>
  );
}
