import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AgentMark, AgentPicker } from "../AgentPicker/index.ts";
import { Alert, AlertDescription, AlertTitle } from "../Alert/index.ts";
import { AppSidebar, type SidebarProject } from "../AppSidebar/index.ts";
import { AvatarStack } from "../Avatar/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { DiffView, type DiffFileData } from "../DiffView/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Add,
  Changes,
  CloseWorkspace,
  Desktop,
  MarkReady,
  Maximise,
  OnlyYou,
  OpenInEditor,
  RequestReview,
  Share,
  Shrink,
  TerminalView,
  Tests,
  TrustEdit,
  Worklog,
} from "../Icon/icons.ts";
import {
  Message,
  MessageAvatar,
  MessageBody,
  MessageHeader,
  MessageName,
} from "../Message/index.ts";
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "../MessageScroller/index.ts";
import { PromptComposer } from "../PromptComposer/index.ts";
import { Separator } from "../Separator/index.ts";
import { SidebarTrigger, useSidebar } from "../Sidebar/index.ts";
import { SplitPanel, type PanelTab } from "../SplitPanel/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { TerminalTab } from "../TerminalTab/index.ts";
import { TopBar, TopBarBranch, TopBarSpacer, TopBarTitle } from "../TopBar/index.ts";
import {
  SessionShell,
  SessionThread,
  SessionThreadColumn,
  type PanelState,
} from "./SessionShell.tsx";

const claude = { name: "Claude" };
const projects: SidebarProject[] = [
  {
    id: "storefront",
    name: "acme/storefront",
    sessions: [
      { id: "empty-cart", title: "Empty cart state", agent: claude, state: "done", time: "now" },
      {
        id: "debounce",
        title: "Search: debounce suggestions",
        agent: { name: "Codex" },
        state: "done",
        time: "21m",
        unread: true,
      },
      { id: "flaky", title: "Fix flaky address test", agent: claude, state: "paused", time: "3h" },
    ],
  },
];

const miniCart = `diff --git a/src/cart/MiniCart.tsx b/src/cart/MiniCart.tsx
--- a/src/cart/MiniCart.tsx
+++ b/src/cart/MiniCart.tsx
@@ -1,9 +1,10 @@
+import { EmptyCart } from "./EmptyCart";
 export function MiniCart() {
   const { items } = useCart();
-  if (!items.length) return null;
+  if (!items.length) return <EmptyCart compact />;
   return (
     <ul className="mini-cart">
       {items.map(renderItem)}
     </ul>
   );
 }
`;
const files: DiffFileData[] = [
  { path: "src/cart/MiniCart.tsx", patch: miniCart, added: 2, removed: 1 },
];

function Placeholder({ children }: { children: ReactNode }) {
  return (
    <p
      style={{ margin: 0, padding: 16, color: "var(--muted-foreground)", font: "var(--type-body)" }}
    >
      {children}
    </p>
  );
}

const tabs: PanelTab[] = [
  {
    id: "changes",
    label: "Changes",
    icon: Changes,
    count: "1",
    countLabel: "1 file",
    content: <DiffView files={files} defaultFilesOpen={false} />,
  },
  {
    id: "worklog",
    label: "Worklog",
    icon: Worklog,
    content: <Placeholder>What the agent did.</Placeholder>,
  },
  {
    id: "tests",
    label: "Tests",
    icon: Tests,
    count: "1",
    countLabel: "1 run",
    content: <Placeholder>The test runs.</Placeholder>,
  },
  {
    id: "terminal",
    label: "Terminal",
    icon: TerminalView,
    content: <TerminalTab initialOutput={"\u001B[90mempty-cart-state $ \u001B[0m"} />,
  },
];

interface ScreenProps {
  shared?: boolean;
  offline?: boolean;
  noTabs?: boolean;
  lower?: readonly string[];
  panel?: PanelState;
  sidebarOpen?: boolean;
  width?: number;
}

/** The sidebar's controls, at the left of the first strip while the sidebar is hidden. */
function Lead() {
  const { open } = useSidebar();
  return open ? null : <SidebarTrigger />;
}

function Screen({
  shared = false,
  offline = false,
  noTabs = false,
  lower = [],
  panel: initialPanel = "shown",
  sidebarOpen = true,
  width = 1360,
}: ScreenProps) {
  const [panel, setPanel] = useState<PanelState>(initialPanel);
  const composer = (
    <PromptComposer
      placeholder="Tell Claude what to do, or @ someone"
      agentState="idle"
      start={
        <>
          <IconButton icon={Add} label="Add a file, a mention or a command" size="sm" />
          <AgentPicker
            agents={[{ id: "claude", name: "Claude", account: "Claude Max" }]}
            agent="claude"
            models={[{ id: "medium", name: "Medium" }]}
            model="medium"
          />
        </>
      }
      below={
        <Button variant="ghost" size="sm">
          <Icon icon={TrustEdit} />
          Allow edits
        </Button>
      }
    />
  );

  const thread = (
    <SessionThread
      aria-label="Conversation"
      header={
        <TopBar>
          <Lead />
          <TopBarTitle>Empty cart state</TopBarTitle>
          <TopBarBranch>feat/empty-cart</TopBarBranch>
          <TopBarSpacer />
          {shared && (
            <AvatarStack
              people={[
                { name: "Sam Okafor", presence: 1 },
                { name: "Maya Lindqvist", presence: 2 },
              ]}
            />
          )}
          <IconButton
            icon={shared ? Share : OnlyYou}
            label={shared ? "Share, 2 people here" : "Share, only you for now"}
          />
          {shared && <IconButton icon={RequestReview} label="Request review" />}
          <IconButton icon={MarkReady} label="Mark ready" />
          {panel === "hidden" && (
            <IconButton
              icon={CloseWorkspace}
              label="Open workspace"
              onClick={() => setPanel("shown")}
            />
          )}
        </TopBar>
      }
      footer={
        <>
          {offline && (
            <Alert role="status">
              <Icon icon={Desktop} />
              <AlertTitle>Sam’s computer is offline</AlertTitle>
              <AlertDescription>
                You can read and write here. Prompts run when it is back.
              </AlertDescription>
            </Alert>
          )}
          {panel === "hidden" && (
            <p style={{ margin: 0, font: "var(--type-caption)", color: "var(--muted-foreground)" }}>
              1 file changed · tests passed ·{" "}
              <Button variant="link" size="sm" onClick={() => setPanel("shown")}>
                Open changes
              </Button>
            </p>
          )}
          {composer}
        </>
      }
    >
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              <MessageScrollerItem>
                <SessionThreadColumn>
                  <Message label="You said" align="end">
                    <MessageBody>
                      Build the empty state for the cart page. Reuse the illustration from the
                      wishlist.
                    </MessageBody>
                  </Message>
                </SessionThreadColumn>
              </MessageScrollerItem>
              <MessageScrollerItem>
                <SessionThreadColumn>
                  <Message label="Claude said" from="agent">
                    <MessageAvatar>
                      <AgentMark name="Claude" />
                    </MessageAvatar>
                    <MessageHeader>
                      <MessageName>Claude</MessageName>
                    </MessageHeader>
                    <MessageBody>
                      I added EmptyCart and used it on the cart page and in the mini-cart, so both
                      show the same empty state.
                    </MessageBody>
                  </Message>
                  <p
                    role="status"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      margin: "12px 0 0",
                      font: "var(--type-caption)",
                      color: "var(--muted-foreground)",
                    }}
                  >
                    <StatusDot state="done" />
                    Claude is done
                  </p>
                </SessionThreadColumn>
              </MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
    </SessionThread>
  );

  return (
    <div style={{ width, height: 760 }}>
      <SessionShell
        defaultSidebarOpen={sidebarOpen}
        sidebar={
          <AppSidebar
            projects={projects}
            currentSessionId="empty-cart"
            account={{ name: "Sam Okafor", presence: 1 }}
            onOpenSession={fn()}
          />
        }
        thread={thread}
        panelState={panel}
        onPanelStateChange={setPanel}
        panel={
          <SplitPanel
            tabs={noTabs ? [] : tabs}
            lower={lower}
            onAdd={fn()}
            onMove={fn()}
            onCloseSplit={fn()}
            empty={
              <Placeholder>Nothing is open. Changes, tests and a terminal open from +.</Placeholder>
            }
            {...(panel === "expanded"
              ? {
                  lead: (
                    <>
                      <strong
                        style={{
                          font: "var(--type-title)",
                          padding: "0 4px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Empty cart state
                      </strong>
                      <Separator
                        orientation="vertical"
                        style={{ height: 16, alignSelf: "center", margin: "0 8px" }}
                      />
                    </>
                  ),
                }
              : {})}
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
        expandedFooter={
          <>
            <p
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                margin: 0,
                font: "var(--type-caption)",
                color: "var(--muted-foreground)",
              }}
            >
              <StatusDot state="done" />
              Claude is done · I added EmptyCart and used it on the cart page…
              <Button variant="link" size="sm" onClick={() => setPanel("shown")}>
                Show conversation
              </Button>
            </p>
            {composer}
          </>
        }
      />
    </div>
  );
}

const meta = {
  title: "Shell/SessionShell",
  component: Screen,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The frame of the session screen: the sidebar on the window, then two panes, the conversation and the panel, 8px apart and from the edge. The conversation is always on the left and the panel on the right, and every participant gets the same frame. The gap between the panes drags, and the panel keeps at least 480px. Either side can be hidden, and the panel can take the conversation's space. The frame answers to its own width: below 1280px the sidebar hides, and below 900px the panel becomes a sheet over the conversation. F6 moves between the sidebar, the conversation and the panel. The stories fill the frame with the real components; what they say is made up.",
      },
    },
  },
} satisfies Meta<typeof Screen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Alone: all three regions. Share shows a lock, and there is no people stack. */
export const Solo: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("navigation", { name: "Sessions" })).toBeVisible();
    await expect(canvas.getByRole("main", { name: "Conversation" })).toBeVisible();
    const output = canvas.getByRole("complementary", { name: "Output" });
    await expect(within(output).getByRole("region", { name: "Panel" })).toBeVisible();
    await expect(
      canvas.getByRole("separator", { name: "Resize the conversation and the panel" }),
    ).toHaveAttribute("aria-valuenow");
    // F6 goes from the sidebar to the conversation to the panel
    canvas.getByRole("button", { name: "Hide sidebar" }).focus();
    await userEvent.keyboard("{F6}");
    await expect(canvas.getByRole("main").contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{F6}");
    await expect(output.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Shift>}{F6}{/Shift}");
    await expect(canvas.getByRole("main").contains(document.activeElement)).toBe(true);
  },
};

/** Shared: the people, Share shows people, and Request review. */
export const Shared: Story = {
  args: { shared: true },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("list", { name: "In this session" }),
    ).toBeVisible();
  },
};

/** The computer that has the files is offline: a banner above the composer names whose it is. */
export const MachineOffline: Story = {
  args: { shared: true, offline: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Sam’s computer is offline")).toBeVisible();
  },
};

/** The panel with nothing open says what it can open. */
export const PaneEmpty: Story = {
  args: { noTabs: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Nothing is open/)).toBeVisible();
  },
};

/** Panel hidden: the conversation takes the whole width, with one line above the composer. */
export const PanelHidden: Story = {
  args: { panel: "hidden" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("complementary")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Open changes" }));
    await expect(canvas.getByRole("complementary", { name: "Output" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Close workspace" }));
    await waitFor(() => expect(canvas.queryByRole("complementary")).toBeNull());
  },
};

/** Sidebar hidden: its toggle moves to the left of the first strip. */
export const SidebarHidden: Story = {
  args: { sidebarOpen: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("navigation")).toBeNull();
    await expect(
      within(canvas.getByRole("main")).getByRole("button", { name: "Show sidebar" }),
    ).toBeVisible();
  },
};

/** Both hidden: the conversation alone. */
export const BothHidden: Story = { args: { sidebarOpen: false, panel: "hidden" } };

/** Panel expanded: it takes the conversation's space, with the composer at its foot. */
export const PanelExpanded: Story = {
  args: { panel: "expanded" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("main")).toBeNull();
    await expect(canvas.getByRole("textbox")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Show conversation" }));
    await expect(canvas.getByRole("main", { name: "Conversation" })).toBeVisible();
  },
};

/** Panel split: Changes with a terminal under it. */
export const PanelSplit: Story = {
  args: { lower: ["terminal"] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("region", { name: "Panel, below" })).toBeVisible();
  },
};

/** Narrower than 1280px: the sidebar hides and both panes stay. */
export const Narrower: Story = {
  args: { width: 1100 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("navigation")).toBeNull());
    await expect(canvas.getByRole("complementary", { name: "Output" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Show sidebar" })).toBeVisible();
  },
};

/** Below 900px: the panel is a sheet over the conversation, which stays. */
export const OnePane: Story = {
  args: { width: 800 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("complementary")).toBeNull());
    // the conversation stays, behind the sheet
    await expect(
      canvas.getByRole("main", { name: "Conversation", hidden: true }),
    ).toBeInTheDocument();
    const sheet = await within(document.body).findByRole("dialog", { name: "Panel" });
    await expect(within(sheet).getByRole("region", { name: "Panel" })).toBeVisible();
  },
};
