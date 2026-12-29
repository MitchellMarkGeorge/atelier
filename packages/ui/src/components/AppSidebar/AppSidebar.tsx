import type { ReactElement, ReactNode } from "react";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../Collapsible/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, Back, Forward, Inbox, NewSession, Search, Settings } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Mark } from "../Mark/index.ts";
import { SessionListItem, type SessionListItemProps } from "../SessionListItem/index.ts";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarTrigger,
} from "../Sidebar/index.ts";
import styles from "./AppSidebar.module.css";

export interface SidebarSession extends Omit<
  SessionListItemProps,
  "current" | "render" | "onClick" | "className"
> {
  id: string;
}

export interface SidebarProject {
  id: string;
  /** the folder's name: "acme/storefront" */
  name: string;
  /** a session waiting on the viewer comes first; the rest are ordered by last activity */
  sessions: readonly SidebarSession[];
  /** folded. Left out, it is open */
  closed?: boolean;
}

export interface AppSidebarProps {
  /** sessions someone has asked the viewer to review. The section shows only when there are any */
  toReview?: readonly SidebarSession[];
  projects: readonly SidebarProject[];
  /** other people's sessions the viewer is in */
  shared?: readonly SidebarSession[];
  /** the session that is shown */
  currentSessionId?: string;
  /** a page is shown in place of a session. Home is where New session goes */
  currentPage?: "home" | "inbox";
  /** makes a row a link: `(session) => <a href={…} />`. Without it rows are buttons */
  renderSession?: (session: SidebarSession) => ReactElement;
  onOpenSession?: (id: string) => void;
  /** a row's actions, shown while it is pointed at or focused: pin, more */
  sessionActions?: (session: SidebarSession) => ReactNode;
  onProjectOpenChange?: (id: string, open: boolean) => void;
  onNewSession?: () => void;
  onSearch?: () => void;
  /** left out while nothing is shared with the viewer or by them: there is no Inbox then */
  onInbox?: () => void;
  /** how many things in the inbox are unread */
  inboxCount?: number;
  onOpenFolder?: () => void;
  /** Back and Forward. Left out, that arrow cannot be pressed */
  onBack?: () => void;
  onForward?: () => void;
  /** in a browser there are no arrows, since it has its own. The mark and the name are there instead */
  arrows?: boolean;
  /** another session waits for the viewer: a dot on the toggle while the sidebar is hidden */
  needsYou?: boolean;
  /** who is signed in. Left out, it says You, and offers Sign in when `onSignIn` is given */
  account?: { name: string; presence?: AvatarProps["presence"] } | undefined;
  onSettings?: () => void;
  /** an `UpdateRow` over the account, while there is something to say about an update */
  update?: ReactNode;
  onSignIn?: () => void;
}

/**
 * The one place to find, start and switch sessions, and to tell your own work from other
 * people's. A header with the toggle, Back and Forward; New session, Search and Inbox; then
 * sections in a fixed order (To review, Projects, Shared with you), which scroll; and one
 * account row at the foot. It needs a `SidebarProvider` above it.
 */
export function AppSidebar({
  toReview = [],
  projects,
  shared = [],
  currentSessionId,
  currentPage,
  renderSession,
  onOpenSession,
  sessionActions,
  onProjectOpenChange,
  onNewSession,
  onSearch,
  onInbox,
  inboxCount = 0,
  onOpenFolder,
  onBack,
  onForward,
  arrows = true,
  needsYou = false,
  account,
  onSettings,
  update,
  onSignIn,
}: AppSidebarProps) {
  const row = (session: SidebarSession) => {
    const { id, ...item } = session;
    const render = renderSession?.(session);
    const actions = sessionActions?.(session);
    return (
      <SidebarMenuItem key={id}>
        <SessionListItem
          {...item}
          current={id === currentSessionId}
          {...(render ? { render } : {})}
          {...(onOpenSession ? { onClick: () => onOpenSession(id) } : {})}
          {...(actions === undefined ? {} : { actions })}
        />
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar aria-label="Sessions">
      <SidebarHeader>
        <SidebarTrigger needsYou={needsYou} />
        {!arrows && (
          <span className={styles.wordmark}>
            <Mark size={16} />
            Atelier
          </span>
        )}
        {arrows && (
          <>
            <IconButton icon={Back} label="Back" size="sm" disabled={!onBack} onClick={onBack} />
            <IconButton
              icon={Forward}
              label="Forward"
              size="sm"
              disabled={!onForward}
              onClick={onForward}
            />
          </>
        )}
      </SidebarHeader>

      <SidebarMenu className={styles.fixed}>
        <SidebarMenuItem>
          <SidebarMenuButton isActive={currentPage === "home"} onClick={onNewSession}>
            <Icon icon={NewSession} />
            <span className={styles.grow}>New session</span>
            <Kbd>⌘N</Kbd>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton onClick={onSearch}>
            <Icon icon={Search} />
            <span className={styles.grow}>Search</span>
            <Kbd>⌘K</Kbd>
          </SidebarMenuButton>
        </SidebarMenuItem>
        {onInbox && (
          <SidebarMenuItem>
            <SidebarMenuButton isActive={currentPage === "inbox"} onClick={onInbox}>
              <Icon icon={Inbox} />
              <span className={styles.grow}>Inbox</span>
              {inboxCount > 0 && (
                <SidebarMenuBadge className={styles.unread}>
                  {inboxCount}
                  <span className={styles.srOnly}> unread</span>
                </SidebarMenuBadge>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>

      <SidebarContent aria-label="Sessions">
        {toReview.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel end={<SidebarMenuBadge>{toReview.length}</SidebarMenuBadge>}>
              To review
            </SidebarGroupLabel>
            <SidebarMenu>{toReview.map(row)}</SidebarMenu>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel
            end={
              onOpenFolder && (
                <IconButton icon={Add} label="Open a folder" size="sm" onClick={onOpenFolder} />
              )
            }
          >
            Projects
          </SidebarGroupLabel>
          {projects.map((project) => (
            <Collapsible
              key={project.id}
              defaultOpen={!project.closed}
              onOpenChange={(open) => onProjectOpenChange?.(project.id, open)}
            >
              <CollapsibleTrigger className={styles.project}>
                <span className={styles.grow}>{project.name}</span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                {project.sessions.length === 0 ? (
                  <p className={styles.none}>No sessions yet</p>
                ) : (
                  <SidebarMenu aria-label={project.name}>{project.sessions.map(row)}</SidebarMenu>
                )}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </SidebarGroup>

        {shared.length > 0 && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel>Shared with you</SidebarGroupLabel>
              <SidebarMenu>{shared.map(row)}</SidebarMenu>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter>
        {update}
        <div className={styles.account}>
          <Avatar
            name={account?.name ?? "You"}
            decorative
            {...(account?.presence === undefined ? {} : { presence: account.presence })}
          />
          <span className={styles.grow}>{account?.name ?? "You"}</span>
          {!account && onSignIn && (
            <Button variant="ghost" size="sm" onClick={onSignIn}>
              Sign in
            </Button>
          )}
          <IconButton icon={Settings} label="Settings" size="sm" onClick={onSettings} />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
