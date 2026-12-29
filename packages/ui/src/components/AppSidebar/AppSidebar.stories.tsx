import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { IconButton } from "../Button/index.ts";
import { More, Pin } from "../Icon/icons.ts";
import { SidebarProvider, SidebarTrigger } from "../Sidebar/index.ts";
import { TopBar, TopBarSpacer, TopBarTitle } from "../TopBar/index.ts";
import { AppSidebar, type SidebarProject, type SidebarSession } from "./AppSidebar.tsx";

const claude = { name: "Claude" };
const projects: SidebarProject[] = [
  {
    id: "storefront",
    name: "acme/storefront",
    sessions: [
      {
        id: "retry",
        title: "Checkout: retry failed payment",
        agent: claude,
        state: "waiting",
        note: "Approve push to origin · from Jonas",
        time: "4m",
        unread: true,
      },
      { id: "empty-cart", title: "Empty cart state", agent: claude, state: "working", time: "now" },
      {
        id: "debounce",
        title: "Search: debounce suggestions",
        agent: { name: "Codex" },
        state: "done",
        time: "21m",
        unread: true,
      },
      { id: "flaky", title: "Fix flaky address test", agent: claude, state: "paused", time: "3h" },
      { id: "cdn", title: "Spike: image CDN", agent: claude, state: "idle", time: "2d" },
    ],
  },
  { id: "tokens", name: "acme/design-tokens", sessions: [] },
];
const toReview: SidebarSession[] = [
  {
    id: "wishlist",
    title: "Wishlist: share by link",
    owner: { name: "Jonas Weber", presence: 4 },
    state: "done",
    note: "Jonas asked · 4 files",
    time: "1h",
  },
];
const shared: SidebarSession[] = [
  {
    id: "email",
    title: "Order confirmation email",
    owner: { name: "Noor Haddad", presence: 3 },
    state: "working",
    time: "4m",
  },
];

/** The window: the sidebar lies on it, with a pane beside it. */
function Window({ children, open = true }: { children: ReactNode; open?: boolean }) {
  return (
    <SidebarProvider defaultOpen={open}>
      <div
        style={{
          position: "relative",
          display: "flex",
          height: 700,
          background: "var(--sidebar)",
          borderRadius: "var(--radius-xl)",
          overflow: "hidden",
        }}
      >
        {children}
      </div>
    </SidebarProvider>
  );
}

function Pane({ lead }: { lead?: ReactNode }) {
  return (
    <main
      style={{
        flex: 1,
        minWidth: 0,
        margin: 8,
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-xl)",
        background: "var(--background)",
      }}
    >
      <TopBar>
        {lead}
        <TopBarTitle>Empty cart state</TopBarTitle>
        <TopBarSpacer />
      </TopBar>
    </main>
  );
}

const meta = {
  title: "Shell/AppSidebar",
  component: AppSidebar,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The one place to find, start and switch sessions, and to tell your own work from other people's. It lies on the window itself, with no edge of its own. A header with the toggle, Back and Forward; New session, Search and Inbox, which do not scroll; then sections in a fixed order: To review (only when someone has asked the viewer), Projects with one collapsible heading per folder, and Shared with you; and an account row at the foot. Hidden means gone: only the toggle is left, at the left of the first pane's strip, and pointing at it or focusing it brings the sidebar over the page. Built from `Sidebar` parts named after shadcn/ui's. This is a first version: the wordmark for a browser, the Linux account menu and the sidebar as a sheet on narrow screens are not built.",
      },
    },
  },
  args: {
    projects,
    toReview,
    shared,
    currentSessionId: "empty-cart",
    inboxCount: 1,
    account: { name: "Sam Okafor", presence: 1 },
    onOpenSession: fn(),
    onNewSession: fn(),
    onSearch: fn(),
    onInbox: fn(),
    onOpenFolder: fn(),
    onBack: fn(),
    onSettings: fn(),
  },
} satisfies Meta<typeof AppSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Shown: every section, with the current session marked. */
export const Expanded: Story = {
  render: (args) => (
    <Window>
      <AppSidebar {...args} />
      <Pane />
    </Window>
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole("navigation", { name: "Sessions" });
    await expect(within(nav).getByRole("group", { name: "To review" })).toBeVisible();
    await expect(within(nav).getByRole("group", { name: "Projects" })).toBeVisible();
    await expect(within(nav).getByRole("group", { name: "Shared with you" })).toBeVisible();
    await expect(within(nav).getByRole("button", { name: /Empty cart state/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(within(nav).getByRole("button", { name: "Forward" })).toBeDisabled();
    await expect(within(nav).getByText("No sessions yet")).toBeVisible();
    await userEvent.click(within(nav).getByRole("button", { name: /Fix flaky address test/ }));
    await expect(args.onOpenSession).toHaveBeenCalledWith("flaky");
    await expect(within(nav).getByRole("button", { name: "Hide sidebar" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};

/** A project folds, and the rest keep their place. */
export const ProjectFolded: Story = {
  render: (args) => (
    <Window>
      <AppSidebar {...args} />
      <Pane />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole("button", { name: "acme/storefront" });
    await userEvent.click(heading);
    await expect(heading).toHaveAttribute("aria-expanded", "false");
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: /Spike: image CDN/ })).toBeNull(),
    );
  },
};

/** Nobody has asked for a review, and nothing is shared: Projects alone. */
export const OnlyProjects: Story = {
  args: { toReview: [], shared: [], inboxCount: 0 },
  render: (args) => (
    <Window>
      <AppSidebar {...args} />
      <Pane />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("group", { name: "To review" })).toBeNull();
  },
};

/** Rows with actions, which show while a row is pointed at or focused. */
export const RowActions: Story = {
  args: {
    sessionActions: () => (
      <>
        <IconButton icon={Pin} label="Pin" size="sm" />
        <IconButton icon={More} label="More" size="sm" />
      </>
    ),
  },
  render: (args) => (
    <Window>
      <AppSidebar {...args} />
      <Pane />
    </Window>
  ),
};

/** In a browser there are no arrows, and rows are links. */
export const InABrowser: Story = {
  args: { arrows: false, renderSession: (session) => <a href={`#${session.id}`} /> },
  render: (args) => (
    <Window>
      <AppSidebar {...args} />
      <Pane />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    await expect(canvas.getByRole("link", { name: /Empty cart state/ })).toHaveAttribute(
      "href",
      "#empty-cart",
    );
  },
};

/** No account: the foot says You, offers Sign in and still has Settings. */
export const SignedOut: Story = {
  args: { account: undefined, onSignIn: fn(), toReview: [], shared: [] },
  render: (args) => (
    <Window>
      <AppSidebar {...args} />
      <Pane />
    </Window>
  ),
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Sign in" }));
    await expect(args.onSignIn).toHaveBeenCalled();
    await expect(within(canvasElement).getByRole("button", { name: "Settings" })).toBeVisible();
  },
};

/** Hidden: nothing is left of it but the toggle, at the left of the first pane's strip. */
export const Hidden: Story = {
  render: (args) => (
    <Window open={false}>
      <AppSidebar {...args} />
      <Pane lead={<SidebarTrigger />} />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("navigation")).toBeNull();
    const toggle = canvas.getByRole("button", { name: "Show sidebar" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    // a click keeps it open
    await userEvent.click(toggle);
    await expect(canvas.getByRole("navigation", { name: "Sessions" })).toBeVisible();
  },
};

/** Hidden, and another session waits for the viewer: a dot on the toggle, and its name says so. */
export const HiddenAndNeedsYou: Story = {
  args: { needsYou: true },
  render: (args) => (
    <Window open={false}>
      <AppSidebar {...args} />
      <Pane lead={<SidebarTrigger needsYou />} />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Show sidebar, a session needs you" }),
    ).toBeVisible();
  },
};

/** Over the page: focusing the toggle brings the sidebar over the pane, and Esc sends it away. */
export const OverThePage: Story = {
  render: (args) => (
    <Window open={false}>
      <AppSidebar {...args} />
      <Pane lead={<SidebarTrigger />} />
    </Window>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("button", { name: "Show sidebar" });
    toggle.focus();
    const nav = await canvas.findByRole("navigation", { name: "Sessions" });
    await expect(nav).toHaveAttribute("data-state", "peek");
    // the sidebar comes before the pane, so Shift+Tab goes into it
    await userEvent.tab({ shift: true });
    await expect(nav.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("navigation")).toBeNull());
    await expect(toggle).toHaveFocus();
    // left open for the picture
    toggle.blur();
    toggle.focus();
    await canvas.findByRole("navigation", { name: "Sessions" });
  },
};
