import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button, type ButtonProps } from "../Button/index.ts";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, Back, Busy, Submenu, type IconComponent } from "../Icon/icons.ts";
import { ScrollArea } from "../ScrollArea/index.ts";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "../Sidebar/index.ts";
import { TopBar, TopBarHeading, TopBarSpacer } from "../TopBar/index.ts";
import styles from "./SettingsLayout.module.css";

export interface SettingsSection {
  id: string;
  label: string;
  icon: IconComponent;
  /** the heading it is listed under: "You", or "This Mac". Sections of one group come together */
  group?: string;
}

export interface SettingsLayoutProps extends Omit<ComponentProps<"div">, "children"> {
  sections: readonly SettingsSection[];
  /** the section that is shown */
  section: string;
  onSectionChange?: (id: string) => void;
  /** makes a section a link, since the address names it: `(section) => <a href={…} />` */
  renderSection?: (section: SettingsSection) => ReactElement;
  /** back to the app: the button over the list, and Esc */
  onClose?: () => void;
  /** a `SettingsPage` */
  children: ReactNode;
}

function groupsOf(sections: readonly SettingsSection[]) {
  const groups: { group: string | undefined; items: SettingsSection[] }[] = [];
  for (const item of sections) {
    const last = groups.at(-1);
    if (last && last.group === item.group) last.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups;
}

/**
 * The frame for everything configured outside a session: the list of sections on the window,
 * and one pane with the page. It opens over the app as a full view. Esc goes back, except from
 * a menu or a dialog, which it closes first.
 */
export function SettingsLayout({
  sections,
  section,
  onSectionChange,
  renderSection,
  onClose,
  className,
  children,
  ...props
}: SettingsLayoutProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- one key, heard from anywhere in the frame
    <div
      data-slot="settings-layout"
      className={cn(styles.window, className)}
      onKeyDown={(event) => {
        // React hears keys from menus and dialogs too, though they are elsewhere on the page
        const inside = event.target instanceof Node && event.currentTarget.contains(event.target);
        if (event.key === "Escape" && inside && !event.defaultPrevented) onClose?.();
      }}
      {...props}
    >
      <div className={styles.frame}>
        <nav aria-label="Settings" className={styles.nav}>
          {onClose && (
            <Button variant="ghost" size="sm" className={cn(styles.back)} onClick={onClose}>
              <Icon icon={Back} />
              Back to Atelier
            </Button>
          )}
          {groupsOf(sections).map(({ group, items }) => (
            <div key={group ?? ""} className={styles.sections}>
              {/* the list is named after it, so it is not read twice */}
              {group !== undefined && (
                <span aria-hidden className={styles.groupName}>
                  {group}
                </span>
              )}
              <SidebarMenu {...(group === undefined ? {} : { "aria-label": group })}>
                {items.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={item.id === section}
                      {...(renderSection ? { render: renderSection(item) } : {})}
                      onClick={() => onSectionChange?.(item.id)}
                    >
                      <Icon icon={item.icon} />
                      {item.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </div>
          ))}
        </nav>
        <main className={styles.pane}>{children}</main>
      </div>
    </div>
  );
}

export interface SettingsPageProps {
  title: string;
  /** the page this one is inside. It is the way back: "Teams › Payments" */
  parent?: { label: string; onPress: () => void };
  /** one sentence saying what the page controls */
  description?: ReactNode;
  children: ReactNode;
}

/** One page: its name in the strip, a sentence, then its rows, which scroll under the strip. */
export function SettingsPage({ title, parent, description, children }: SettingsPageProps) {
  return (
    <>
      <TopBar>
        {parent && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className={cn(styles.parent)}
              onClick={parent.onPress}
            >
              {parent.label}
            </Button>
            <Icon icon={Submenu} size={14} />
          </>
        )}
        <TopBarHeading>{title}</TopBarHeading>
        <TopBarSpacer />
      </TopBar>
      <ScrollArea aria-label={title} className={cn(styles.scroll)}>
        <div className={styles.page}>
          {description !== undefined && <p className={styles.description}>{description}</p>}
          {children}
        </div>
      </ScrollArea>
    </>
  );
}

export interface SettingsGroupProps extends ComponentProps<"section"> {
  /** "Folders", "Window" */
  heading?: string;
  /** beside the heading: a button that adds a row */
  action?: ReactNode;
  /** no card around them: what is inside draws its own, as a list of MCP servers does */
  plain?: boolean;
}

/** Rows that belong together, on one card under a heading. */
export function SettingsGroup({
  heading,
  action,
  plain = false,
  className,
  children,
  ...props
}: SettingsGroupProps) {
  return (
    <section
      data-slot="settings-group"
      className={cn(styles.group, className)}
      {...(heading === undefined ? {} : { "aria-label": heading })}
      {...props}
    >
      {(heading !== undefined || action !== undefined) && (
        <div className={styles.groupHead}>
          <h2 className={styles.heading}>{heading}</h2>
          {action}
        </div>
      )}
      {plain ? children : <div className={styles.card}>{children}</div>}
    </section>
  );
}

export interface SettingsRowProps {
  label: string;
  description?: ReactNode;
  /** before the words: an icon, or a person's avatar */
  mark?: ReactNode;
  /** exactly one control: a `Switch`, a `Select`, or a button. The label names it */
  children?: ReactNode;
  /**
   * there is no field here to name: only words, or a button, whose own words name it. Two
   * buttons may share a row
   */
  button?: boolean;
  /** the control is wide, such as a command to type: it goes under the label, above the description */
  stacked?: boolean;
  /** the change is on its way */
  saving?: boolean;
  /** the change did not take, and the control is back where it was: why */
  error?: string;
  /** set by the organization: why the control cannot be used. It takes the description's place */
  managed?: string;
}

/**
 * One setting: a label and description on the left and exactly one control on the right. There
 * is no Save button: a change applies at once. Anything destructive or costly is a button that
 * opens an `AlertDialog`.
 */
export function SettingsRow({
  label,
  description,
  mark,
  children,
  button = false,
  stacked = false,
  saving = false,
  error,
  managed,
}: SettingsRowProps) {
  const about = managed ?? description;
  if (button) {
    return (
      <div data-slot="settings-row" className={styles.row}>
        {mark !== undefined && <span className={styles.mark}>{mark}</span>}
        <div className={styles.words}>
          <span className={styles.label}>{label}</span>
          {about !== undefined && <span className={styles.about}>{about}</span>}
        </div>
        {children !== undefined && <div className={styles.control}>{children}</div>}
      </div>
    );
  }
  if (stacked) {
    return (
      <Field
        disabled={managed !== undefined}
        data-slot="settings-row"
        aria-busy={saving || undefined}
        className={cn(styles.stacked)}
      >
        <FieldLabel className={cn(styles.label)}>{label}</FieldLabel>
        {children}
        {about !== undefined && <FieldDescription>{about}</FieldDescription>}
        {error !== undefined && <FieldError>{error}</FieldError>}
      </Field>
    );
  }
  return (
    <Field
      orientation="horizontal"
      disabled={managed !== undefined}
      data-slot="settings-row"
      aria-busy={saving || undefined}
      className={cn(styles.row)}
    >
      {mark !== undefined && <span className={styles.mark}>{mark}</span>}
      <FieldContent>
        <FieldLabel className={cn(styles.label)}>{label}</FieldLabel>
        {about !== undefined && <FieldDescription>{about}</FieldDescription>}
        {error !== undefined && <FieldError>{error}</FieldError>}
      </FieldContent>
      {saving && (
        <span role="status" className={styles.saving}>
          <Icon icon={Busy} size={14} />
          <span className={styles.srOnly}>Saving {label}</span>
        </span>
      )}
      <div className={styles.control}>{children}</div>
    </Field>
  );
}

/** The last row of a list: adds to it. "Add a file" */
export function SettingsAdd({ children, ...props }: ButtonProps) {
  return (
    <div data-slot="settings-row" className={styles.add}>
      <Button variant="ghost" size="sm" {...props}>
        <Icon icon={Add} />
        {children}
      </Button>
    </div>
  );
}
