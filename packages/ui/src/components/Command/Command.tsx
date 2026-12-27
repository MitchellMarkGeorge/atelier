import type { ComponentProps, ReactNode } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { useFormatKeys } from "../../lib/platform.tsx";
import { menuStyles } from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import { Problem, Search } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Skeleton } from "../Skeleton/index.ts";
import styles from "./Command.module.css";

export type CommandProps<Item> = Autocomplete.Root.Props<Item> & { className?: string };

/**
 * A searchable list: the base of the command palette, the mention menu and the slash menu.
 * Give it `items`, as groups (`{ value: "Sessions", items: [...] }`) or a flat list, and it
 * filters them as the person types. The first result is highlighted, arrows move, Enter runs
 * it. Focus stays in the input the whole time.
 *
 * The parts are named as shadcn/ui's command. Underneath it is Base UI's autocomplete, not cmdk.
 */
export function Command<Item>({ className, ...props }: CommandProps<Item>) {
  const Root = Autocomplete.Root as (props: Autocomplete.Root.Props<Item>) => ReactNode;
  return (
    <div data-slot="command" className={cn(styles.command, className)}>
      <Root open inline autoHighlight="always" keepHighlight {...props} />
    </div>
  );
}

export interface CommandDialogProps extends Omit<DialogPrimitive.Root.Props, "children"> {
  /** the dialog's name for screen readers */
  title?: string;
  className?: string;
  children?: ReactNode;
}

/** A `Command` as the palette: in a dialog near the top of the window. Esc closes it. */
export function CommandDialog({
  title = "Command palette",
  className,
  children,
  ...props
}: CommandDialogProps) {
  return (
    <DialogPrimitive.Root {...props}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className={styles.overlay} />
        <DialogPrimitive.Popup
          data-slot="command-dialog"
          aria-label={title}
          className={cn(styles.dialog, className)}
        >
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** The search row, 40px. The mention and slash menus leave it out: the composer is their input. */
export function CommandInput({ className, ...props }: Autocomplete.Input.Props) {
  return (
    <Autocomplete.InputGroup data-slot="command-input-wrapper" className={styles.inputRow}>
      <Icon icon={Search} />
      <Autocomplete.Input
        data-slot="command-input"
        className={mergeClassName(styles.input, className)}
        {...props}
      />
    </Autocomplete.InputGroup>
  );
}

/** The results. It also tells screen readers how many there are, politely. */
export function CommandList({ className, ...props }: Autocomplete.List.Props) {
  return (
    <Autocomplete.List
      data-slot="command-list"
      className={mergeClassName(styles.list, className)}
      {...props}
    />
  );
}

/** How many results there are, read out politely and not shown: "5 results". */
export function CommandStatus({ className, ...props }: Autocomplete.Status.Props) {
  return (
    <Autocomplete.Status
      data-slot="command-status"
      className={mergeClassName(styles.status, className)}
      {...props}
    />
  );
}

/** Shown when nothing matches: say what was searched ("No sessions, files or actions match"). */
export function CommandEmpty({ className, ...props }: Autocomplete.Empty.Props) {
  return (
    <Autocomplete.Empty
      data-slot="command-empty"
      className={mergeClassName(styles.empty, className)}
      {...props}
    />
  );
}

/** Rows standing in for results that are on their way. Show it only after 200ms of waiting. */
export function CommandLoading({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="command-loading"
      role="status"
      aria-label="Searching"
      className={cn(styles.loading, className)}
      {...props}
    >
      <Skeleton className={styles.bar} />
      <Skeleton className={styles.bar} />
    </div>
  );
}

/** Shown when the search itself failed: what went wrong, in the danger colour. */
export function CommandError({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="command-error" role="alert" className={cn(styles.error, className)} {...props}>
      <Icon icon={Problem} size={14} />
      <span>{children}</span>
    </div>
  );
}

export interface CommandGroupProps extends Autocomplete.Group.Props {
  /** the small label over the group. Groups always come in the same order */
  heading?: ReactNode;
}

export function CommandGroup({ heading, className, children, ...props }: CommandGroupProps) {
  return (
    <Autocomplete.Group
      data-slot="command-group"
      className={mergeClassName(menuStyles.group, className)}
      {...props}
    >
      {heading !== undefined && (
        <Autocomplete.GroupLabel className={menuStyles.label}>{heading}</Autocomplete.GroupLabel>
      )}
      {children}
    </Autocomplete.Group>
  );
}

/** Draws each item of the group it is in: `<CommandCollection>{(item) => <CommandItem … />}</CommandCollection>`. */
export const CommandCollection = Autocomplete.Collection;

/**
 * One result: a leading mark, its name, a `CommandContext` and a `CommandShortcut`.
 * Pass the item itself as `value`.
 */
export function CommandItem({ className, ...props }: Autocomplete.Item.Props) {
  return (
    <Autocomplete.Item
      data-slot="command-item"
      className={mergeClassName(cn(menuStyles.item, styles.item), className)}
      {...props}
    />
  );
}

/** A result's quiet context, after its name: the repository a session is in. */
export function CommandContext({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="command-context" className={cn(styles.context, className)} {...props} />;
}

/** A result's shortcut, at the right. Written as on the Mac. */
export function CommandShortcut({ className, children, ...props }: ComponentProps<"span">) {
  const formatKeys = useFormatKeys();
  return (
    <span data-slot="command-shortcut" className={cn(menuStyles.shortcut, className)} {...props}>
      {typeof children === "string" ? formatKeys(children) : children}
    </span>
  );
}

export function CommandSeparator({ className, ...props }: Autocomplete.Separator.Props) {
  return (
    <Autocomplete.Separator
      data-slot="command-separator"
      className={mergeClassName(menuStyles.separator, className)}
      {...props}
    />
  );
}

/** The palette's foot, with its key hints. */
export function CommandFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="command-footer" className={cn(styles.footer, className)} {...props} />;
}

/** One hint in the footer: keys, then what they do. `<CommandHint keys={["↑", "↓"]}>move</CommandHint>` */
export function CommandHint({
  keys,
  className,
  children,
  ...props
}: ComponentProps<"span"> & { keys: string[] }) {
  return (
    <span data-slot="command-hint" className={cn(styles.hint, className)} {...props}>
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
      {children}
    </span>
  );
}
