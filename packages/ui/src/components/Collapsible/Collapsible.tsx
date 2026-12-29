import { useRef, type ReactNode } from "react";
import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Expand } from "../Icon/icons.ts";
import styles from "./Collapsible.module.css";

/** Shows and hides one section of detail in place: a step, a file section in the diff. */
export function Collapsible(props: CollapsiblePrimitive.Root.Props) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

/**
 * The row that is pressed. A chevron leads it, pointing right when closed and down when open.
 * It is decoration: the button says whether it is expanded.
 */
export function CollapsibleTrigger({
  className,
  children,
  ...props
}: CollapsiblePrimitive.Trigger.Props) {
  return (
    <CollapsiblePrimitive.Trigger
      data-slot="collapsible-trigger"
      className={mergeClassName(styles.trigger, className)}
      {...props}
    >
      <span className={styles.chevron}>
        <Icon icon={Expand} size={14} />
      </span>
      {children}
    </CollapsiblePrimitive.Trigger>
  );
}

/** What opens. Only its height moves. Pass `keepMounted` when it must stay searchable while closed. */
export function CollapsibleContent({ className, ...props }: CollapsiblePrimitive.Panel.Props) {
  return (
    <CollapsiblePrimitive.Panel
      data-slot="collapsible-content"
      className={mergeClassName(styles.panel, className)}
      {...props}
    />
  );
}

export interface FoldProps {
  /** false folds it away. It leaves the page once it is folded */
  open: boolean;
  /** what folds. On its way out it stays as it last was, so the parent can drop it at once */
  children: ReactNode;
  /** the id of what folds, for a button's `aria-controls` */
  id?: string;
}

/**
 * Something that comes and goes by itself, with no button of its own: what the agent asks, a
 * turn's steps, a thread that was resolved. Only its height and opacity move, so what is around
 * it closes up and does not jump. Keep it mounted and change `open`; what is open when it
 * mounts is just there. In a column with a gap, the column sets `--fold-gap` to that gap.
 */
export function Fold({ open, children, id }: FoldProps) {
  const last = useRef(children);
  if (open) last.current = children;
  return (
    <CollapsiblePrimitive.Root open={open} className={styles.fold}>
      <CollapsiblePrimitive.Panel
        data-slot="fold"
        className={styles.folding}
        // on its way out it can no longer be pressed
        inert={!open}
        {...(id === undefined ? {} : { id })}
      >
        <div className={styles.folded}>{open ? children : last.current}</div>
      </CollapsiblePrimitive.Panel>
    </CollapsiblePrimitive.Root>
  );
}

/**
 * A set of sections where opening one closes the others: the three parts of a rollback
 * confirmation. Pass `multiple` to let several stay open.
 */
export function Accordion<Value>({ className, ...props }: AccordionPrimitive.Root.Props<Value>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={mergeClassName(styles.accordion, className)}
      {...props}
    />
  );
}

export function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={mergeClassName(styles.item, className)}
      {...props}
    />
  );
}

/** A section's heading, which is pressed. Its chevron trails. */
export function AccordionTrigger({
  className,
  children,
  ...props
}: AccordionPrimitive.Trigger.Props) {
  return (
    <AccordionPrimitive.Header className={styles.heading}>
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={mergeClassName(styles.accordionTrigger, className)}
        {...props}
      >
        {children}
        <span className={styles.chevron}>
          <Icon icon={Expand} size={14} />
        </span>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

export function AccordionContent({
  className,
  children,
  ...props
}: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={mergeClassName(styles.panel, className)}
      {...props}
    >
      <div className={styles.accordionBody}>{children}</div>
    </AccordionPrimitive.Panel>
  );
}
