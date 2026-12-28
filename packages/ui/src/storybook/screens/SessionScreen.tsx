// The session screen, put together from the package's own components for the whole-screen stories.
import { useState, type ReactNode } from "react";
import { AgentMark, AgentPicker } from "../../components/AgentPicker/index.ts";
import {
  AppSidebar,
  type SidebarProject,
  type SidebarSession,
} from "../../components/AppSidebar/index.ts";
import { Avatar, AvatarStack, type AvatarProps } from "../../components/Avatar/index.ts";
import { Button, IconButton } from "../../components/Button/index.ts";
import { ContextStrip } from "../../components/ContextStrip/index.ts";
import { DiffView, type DiffFileData } from "../../components/DiffView/index.ts";
import { EmptyState } from "../../components/EmptyState/index.ts";
import { Icon } from "../../components/Icon/index.ts";
import {
  Add,
  AddPerson,
  Changes,
  CloseWorkspace,
  Comments,
  MarkReady,
  Maximise,
  MentionSign,
  OnlyYou,
  OpenInEditor,
  Plan as PlanIcon,
  RequestReview,
  Share,
  Shrink,
  Tests,
  TrustEdit,
  Worklog as WorklogIcon,
} from "../../components/Icon/icons.ts";
import { IntegrationChip } from "../../components/IntegrationChip/index.ts";
import type { MentionMenuGroup } from "../../components/MentionMenu/index.ts";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "../../components/MessageScroller/index.ts";
import { PlanChecklist } from "../../components/Plan/index.ts";
import { PromptComposer, type PromptComposerProps } from "../../components/PromptComposer/index.ts";
import { SessionBanner, type BannerFact } from "../../components/SessionBanner/index.ts";
import {
  SessionShell,
  SessionThread,
  SessionThreadColumn,
  type PanelState,
} from "../../components/SessionShell/index.ts";
import { SidebarTrigger, useSidebar } from "../../components/Sidebar/index.ts";
import { SplitPanel, type PanelTab } from "../../components/SplitPanel/index.ts";
import { StatusDot, type StatusDotState } from "../../components/StatusDot/index.ts";
import { TestResults, type TestRunData } from "../../components/TestResults/index.ts";
import { TopBar, TopBarBranch, TopBarSpacer, TopBarTitle } from "../../components/TopBar/index.ts";
import { UsageReadout, type UsageReadoutProps } from "../../components/UsageReadout/index.ts";
import { Worklog, type WorklogTurn } from "../../components/Worklog/index.ts";
import { MAYA, NOOR, files as changed, plan, projects, sharedWithMe, toReview } from "./data.tsx";
import styles from "./screens.module.css";

export type Person = { name: string; presence: NonNullable<AvatarProps["presence"]> };

/** One line about the agent after the last event. */
export function StatusLine({ state, children }: { state: StatusDotState; children: ReactNode }) {
  return (
    <p role="status" className={styles.status}>
      <StatusDot state={state} />
      {children}
    </p>
  );
}

/** The sidebar's button, at the start of the strip while the sidebar is hidden. */
export function Lead() {
  const { open } = useSidebar();
  return open ? null : <SidebarTrigger />;
}

const BRIEF =
  "When the cart has no items, show the basket illustration, “Your cart is empty” and one action back to the shop. Same on the cart page and in the mini-cart.";

const person = ({ name, presence }: Person, note: string) => ({
  id: name,
  label: name,
  note,
  mark: <Avatar name={name} presence={presence} size="sm" decorative />,
  mention: name.split(" ")[0] ?? name,
});
function mention(query: string): MentionMenuGroup[] {
  const groups: MentionMenuGroup[] = [
    {
      id: "agents",
      label: "Your agents",
      items: [
        {
          id: "claude",
          label: "Claude",
          note: "Changes the code",
          mark: <AgentMark name="Claude" size="sm" />,
          mention: "Claude",
        },
      ],
    },
    {
      id: "known",
      label: "People you have worked with",
      items: [person(MAYA, "Not in this session"), person(NOOR, "Not in this session")],
    },
  ];
  return groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.label.toLowerCase().includes(query.toLowerCase())),
  }));
}

export interface SessionScreenProps {
  /** whose screen it is. Everyone sees the same frame; the owner alone directs the agent */
  viewer: Person;
  owner?: boolean;
  /** everyone in the session. Left out while it is private */
  people?: readonly Person[];
  sidebar?: { projects?: SidebarProject[]; shared?: SidebarSession[]; inbox?: number };
  /** the conversation, one entry for each event */
  events: readonly ReactNode[];
  /** above the composer: the folded plan, or what the agent asks */
  asking?: ReactNode;
  composer?: Partial<PromptComposerProps>;
  usage?: UsageReadoutProps;
  facts?: readonly BannerFact[];
  files?: readonly DiffFileData[];
  turns?: readonly WorklogTurn[];
  runs?: readonly TestRunData[];
  /** the threads of the Comments tab, and how many there are */
  comments?: { count: number; content: ReactNode };
  hasPlan?: boolean;
  /** first in the panel: the Summary, once the session is ready */
  summary?: PanelTab;
  tab?: string;
  panel?: PanelState;
  ready?: boolean;
  onShare?: () => void;
  onReady?: () => void;
  onNewSession?: () => void;
  /** a dialog over the screen */
  children?: ReactNode;
}

export function SessionScreen({
  viewer,
  owner = true,
  people = [],
  sidebar = {},
  events,
  asking,
  composer,
  usage = { context: 0.38, read: 71_000, cached: 52_000, written: 8000, turns: 2 },
  facts = [],
  files = changed,
  turns = [],
  runs = [],
  comments,
  hasPlan = false,
  summary,
  tab: firstTab = "changes",
  panel: firstPanel = "shown",
  ready = false,
  onShare,
  onReady,
  onNewSession = () => {},
  children,
}: SessionScreenProps) {
  const [panel, setPanel] = useState<PanelState>(firstPanel);
  const [tab, setTab] = useState(firstTab);
  const shared = people.length > 0;

  const tabs: PanelTab[] = [
    ...(summary ? [summary] : []),
    ...(hasPlan
      ? [
          {
            id: "plan",
            label: "Plan",
            icon: PlanIcon,
            count: "2/3",
            countLabel: "2 of 3 done",
            content: (
              <div className={styles.tab}>
                <PlanChecklist items={plan} />
              </div>
            ),
          },
        ]
      : []),
    {
      id: "changes",
      label: "Changes",
      icon: Changes,
      ...(files.length > 0
        ? { count: String(files.length), countLabel: `${files.length} files` }
        : {}),
      content: <DiffView files={files} defaultFilesOpen={false} onViewedChange={() => {}} />,
    },
    {
      id: "worklog",
      label: "Worklog",
      icon: WorklogIcon,
      content: <Worklog turns={turns} />,
    },
    {
      id: "tests",
      label: "Tests",
      icon: Tests,
      ...(runs.length > 0 ? { count: String(runs.length), countLabel: `${runs.length} run` } : {}),
      content:
        runs.length > 0 ? (
          <div className={styles.tab}>
            <TestResults runs={runs} />
          </div>
        ) : (
          <EmptyState
            illustration="tests"
            title="No tests have run yet"
            actions={
              <Button variant="outline" size="sm">
                Ask Claude to run them
              </Button>
            }
          >
            When the agent runs your tests, each run is kept here with its result.
          </EmptyState>
        ),
    },
    ...(comments
      ? [
          {
            id: "comments",
            label: "Comments",
            icon: Comments,
            count: String(comments.count),
            countLabel: `${comments.count} threads`,
            content: <div className={styles.tab}>{comments.content}</div>,
          },
        ]
      : []),
  ];

  const field = (
    <PromptComposer
      placeholder={
        owner
          ? shared
            ? "Tell Claude what to do, or write to everyone"
            : "Tell Claude what to do, or @ someone"
          : "Write to everyone, or @ your own agent"
      }
      menus={{ "@": mention }}
      onSubmit={() => {}}
      start={
        owner ? (
          <>
            <IconButton icon={Add} label="Add a file, a mention or a command" size="sm" />
            <AgentPicker
              agents={[{ id: "claude", name: "Claude", account: "Claude Max" }]}
              agent="claude"
              models={[{ id: "medium", name: "Medium" }]}
              model="medium"
            />
          </>
        ) : (
          <>
            <IconButton icon={Add} label="Add a file" size="sm" />
            <IconButton icon={MentionSign} label="Mention someone" size="sm" />
          </>
        )
      }
      {...(owner
        ? {
            onStop: () => {},
            below: (
              <>
                <Button variant="ghost" size="sm">
                  <Icon icon={TrustEdit} />
                  Allow edits
                </Button>
                <UsageReadout {...usage} />
              </>
            ),
          }
        : {})}
      {...composer}
    />
  );

  return (
    <div className={styles.screen}>
      <SessionShell
        sidebar={
          <AppSidebar
            projects={sidebar.projects ?? projects()}
            {...(shared
              ? { toReview, shared: sidebar.shared ?? sharedWithMe, onInbox: () => {} }
              : {})}
            currentSessionId="empty-cart"
            account={viewer}
            inboxCount={sidebar.inbox ?? 0}
            onNewSession={onNewSession}
            onSearch={() => {}}
            onOpenFolder={() => {}}
            onSettings={() => {}}
            onOpenSession={() => {}}
          />
        }
        panelState={panel}
        onPanelStateChange={setPanel}
        thread={
          <SessionThread
            aria-label="Conversation"
            header={
              <TopBar>
                <Lead />
                <TopBarTitle>Empty cart state</TopBarTitle>
                <TopBarBranch>feat/empty-cart</TopBarBranch>
                <TopBarSpacer />
                {shared && <AvatarStack people={people} />}
                <IconButton
                  icon={shared ? (owner ? AddPerson : Share) : OnlyYou}
                  label={shared ? `Share, ${people.length} people here` : "Share, only you for now"}
                  {...(onShare ? { onClick: onShare } : {})}
                />
                {owner && shared && <IconButton icon={RequestReview} label="Request review" />}
                {owner && !ready && (
                  <IconButton
                    icon={MarkReady}
                    label="Mark ready"
                    {...(onReady ? { onClick: onReady } : {})}
                  />
                )}
                {panel === "hidden" && (
                  <IconButton
                    icon={CloseWorkspace}
                    label="Open workspace"
                    onClick={() => setPanel("shown")}
                  />
                )}
              </TopBar>
            }
            context={
              <ContextStrip brief={BRIEF} edited="Edited by Noor · 09:58">
                <IntegrationChip service="linear" identifier="SHOP-482" label="Empty cart state" />
                <IntegrationChip service="figma" label="Cart / Empty" />
              </ContextStrip>
            }
            footer={
              <>
                <SessionBanner facts={facts} />
                {asking}
                {field}
              </>
            }
          >
            <MessageScrollerProvider>
              <MessageScroller>
                <MessageScrollerViewport>
                  <MessageScrollerContent>
                    {events.map((event, index) => (
                      // the events of a story never change places
                      // oxlint-disable-next-line react/no-array-index-key
                      <MessageScrollerItem key={index}>
                        <SessionThreadColumn>{event}</SessionThreadColumn>
                      </MessageScrollerItem>
                    ))}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          </SessionThread>
        }
        panel={
          <SplitPanel
            tabs={tabs}
            selected={tab}
            onSelectedChange={setTab}
            onAdd={() => {}}
            actions={
              <>
                <IconButton icon={OpenInEditor} label="Open in your editor" size="sm" />
                {panel === "expanded" ? (
                  <IconButton
                    icon={Shrink}
                    label="Shrink"
                    size="sm"
                    onClick={() => setPanel("shown")}
                  />
                ) : (
                  <IconButton
                    icon={Maximise}
                    label="Expand"
                    size="sm"
                    onClick={() => setPanel("expanded")}
                  />
                )}
                <IconButton
                  icon={CloseWorkspace}
                  label="Close workspace"
                  size="sm"
                  onClick={() => setPanel("hidden")}
                />
              </>
            }
          />
        }
        expandedFooter={field}
      />
      {children}
    </div>
  );
}
