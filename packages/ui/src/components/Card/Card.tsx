import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import styles from "./Card.module.css";

/**
 * Groups related content that stands apart from the thread: a summary, a pull request, a
 * runner. Draw it as an `article` or a `section` with a heading when it is a unit by itself
 * (`render` is not needed: pass `role` or wrap it). Never put a card in a card, and give it at
 * most one primary action, in its footer.
 */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card" className={cn(styles.card, className)} {...props} />;
}

/** The strip at the top: a title, with a `CardAction` at its right. A hairline divides it from the body. */
export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn(styles.header, className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-title" className={cn(styles.title, className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="card-description" className={cn(styles.description, className)} {...props} />
  );
}

/** At the right of the header: a badge or one quiet button. */
export function CardAction({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-action" className={cn(styles.action, className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn(styles.content, className)} {...props} />;
}

/** The actions, under a hairline. The one primary action goes first. */
export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn(styles.footer, className)} {...props} />;
}
