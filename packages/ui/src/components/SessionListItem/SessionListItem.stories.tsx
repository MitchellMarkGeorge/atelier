import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { IconButton } from "../Button/index.ts";
import { More, Pin } from "../Icon/icons.ts";
import { SessionListItem } from "./SessionListItem.tsx";

const meta = {
  title: "Shell/SessionListItem",
  component: SessionListItem,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ width: 252, padding: 8, background: "var(--sidebar)" }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "One session in the sidebar. It answers what it is, what state it is in, and whether it needs the viewer. Your own is one 30px line: the agent's mark with the state dot, the title and the time. Someone else's is 44px, with the owner's avatar and their name under the title. The dot differs by colour alone, so its word is in the row's accessible name and in a tooltip. This is a first version: the card on Home comes with Home.",
      },
    },
  },
  args: { agent: { name: "Claude" }, time: "21m", timestamp: "Today at 14:02" },
} satisfies Meta<typeof SessionListItem>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Working. */
export const Working: Story = {
  args: { title: "Empty cart state", state: "working", time: "now" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", {
        name: /Empty cart state\s*, Claude, Working\s*, now/,
      }),
    ).toBeVisible();
  },
};

/** Waiting on you: a second line names the exact thing. */
export const WaitingOnYou: Story = {
  args: {
    title: "Checkout: retry failed payment",
    state: "waiting",
    note: "Approve push to origin · from Jonas",
    time: "4m",
    unread: true,
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", {
        name: /Checkout: retry failed payment\s*, Claude, Waiting for you\s*,\s*Approve push to origin · from Jonas\s*, 4m/,
      }),
    ).toBeVisible();
  },
};

/** Done, and unread: the title is heavier. */
export const DoneUnread: Story = {
  args: { title: "Search: debounce suggestions", state: "done", unread: true },
};

/** Paused. */
export const Paused: Story = {
  args: { title: "Fix flaky address test", state: "paused", time: "3h" },
};

/** Idle. */
export const Idle: Story = { args: { title: "Spike: image CDN", state: "idle", time: "2d" } };

/** Offline: the computer that has the session's files cannot be reached. */
export const Offline: Story = {
  args: { title: "Guest checkout address form", state: "offline", time: "5h" },
};

/** The session that is shown. As a link it has `aria-current`. */
export const Current: Story = {
  args: {
    title: "Empty cart state",
    state: "working",
    time: "now",
    current: true,
    render: <a href="#empty-cart" />,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link")).toHaveAttribute("aria-current", "page");
  },
};

/** Someone else's session: the owner's avatar, and their name under the title. */
export const Shared: Story = {
  args: {
    title: "Order confirmation email",
    state: "working",
    owner: { name: "Noor Haddad", presence: 3 },
    time: "4m",
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", {
        name: /Order confirmation email\s*, Noor Haddad’s session, Working\s*,\s*Noor Haddad\s*, 4m/,
      }),
    ).toBeVisible();
  },
};

/** To review: the second line says who asked and how much there is. */
export const ToReview: Story = {
  args: {
    title: "Wishlist: share by link",
    state: "done",
    owner: { name: "Jonas Weber", presence: 4 },
    note: "Jonas asked · 4 files",
    time: "1h",
  },
};

/** A long title truncates. Nothing wraps. */
export const LongTitle: Story = {
  args: {
    title: "Show an illustration and a way back to the shop when the cart is empty",
    state: "waiting",
    note: "Approve running the whole end-to-end suite against staging",
  },
};

/** Row actions take the time's place while the row is pointed at or focused. */
export const WithActions: Story = {
  args: {
    title: "Empty cart state",
    state: "working",
    onClick: fn(),
    actions: (
      <>
        <IconButton icon={Pin} label="Pin" size="sm" />
        <IconButton icon={More} label="More" size="sm" />
      </>
    ),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Empty cart state/ }));
    await expect(args.onClick).toHaveBeenCalled();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Pin" })).toHaveFocus();
  },
};
