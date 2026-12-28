import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import { Inbox, InboxEmpty, InboxItem } from "./InboxItem.tsx";

const jonas = { name: "Jonas Weber", presence: 4 } as const;
const maya = { name: "Maya Lindqvist", presence: 2 } as const;

const meta = {
  title: "People/InboxItem",
  component: InboxItem,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="wide">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "One thing that wants the viewer's attention, from any session. Its title goes to the exact event. An approval comes first, with its buttons in the row, which work as they do in the thread. Items clear themselves when their cause is gone.",
      },
    },
  },
  args: {
    kind: "approval",
    title: "Approve push to origin",
    time: "40s",
    person: jonas,
    note: "From Jonas’s prompt in Checkout: retry failed payment",
    unread: true,
    onOpen: fn(),
  },
  render: (args) => (
    <Inbox>
      <InboxItem {...args} />
    </Inbox>
  ),
} satisfies Meta<typeof InboxItem>;

export default meta;
type Story = StoryObj<typeof meta>;

function Approving() {
  const [receipt, setReceipt] = useState<string>();
  return (
    <InboxItem
      kind="approval"
      title="Approve push to origin"
      time="40s"
      person={jonas}
      note="From Jonas’s prompt in Checkout: retry failed payment"
      unread={receipt === undefined}
      {...(receipt === undefined ? {} : { receipt })}
    >
      <Button size="sm" onClick={() => setReceipt("You approved · 10:42")}>
        Approve once
      </Button>
      <Button variant="outline" size="sm" onClick={() => setReceipt("You refused · 10:42")}>
        Refuse
      </Button>
    </InboxItem>
  );
}

/** The inbox, with each kind. Answering an approval in the row leaves its receipt. */
export const List: Story = {
  render: () => (
    <Inbox>
      <Approving />
      <InboxItem
        kind="ready"
        title="Search: debounce suggestions is ready"
        time="21m"
        note="Claude finished · 4 files · tests pass"
        unread
      />
      <InboxItem
        kind="mention"
        title="Sam invited you and asked you something"
        time="1h"
        person={{ name: "Sam Okafor", presence: 1 }}
        note="“does this empty state match the design?”"
        unread
      />
      <InboxItem
        kind="problem"
        title="Your MacBook went offline"
        time="2h"
        note="2 sessions wait for it"
      />
      <InboxItem
        kind="comment"
        title="Noor commented on EmptyCart.tsx"
        time="3h"
        person={{ name: "Noor Haddad", presence: 3 }}
        note="Line 6 · “Should this be a heading?”"
      />
    </Inbox>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [first] = within(canvas.getByRole("list", { name: "Inbox" })).getAllByRole("listitem");
    if (!first) throw new Error("the inbox is empty");
    await expect(within(first).getByRole("img", { name: "Waiting for you, unread" })).toBeVisible();
    await userEvent.click(within(first).getByRole("button", { name: "Approve once" }));
    await expect(within(first).getByRole("status")).toHaveTextContent("You approved · 10:42");
    await expect(within(first).queryByRole("button", { name: "Refuse" })).toBeNull();
  },
};

/** An approval that waits, with its buttons in the row. */
export const Approval: Story = {
  render: () => (
    <Inbox>
      <Approving />
    </Inbox>
  ),
};

/** Unread: the title is heavier, and the dot's name says so. */
export const Unread: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: args.title }));
    await expect(args.onOpen).toHaveBeenCalled();
  },
};

/** Read. */
export const Read: Story = {
  args: { kind: "mention", title: "Maya mentioned you", time: "1h", person: maya, unread: false },
};

/** The one that is open beside the list. As a link. */
export const Selected: Story = {
  args: { selected: true, render: <a href="#event" /> },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link")).toHaveAttribute("aria-current", "true");
  },
};

/** Someone else answered it first. */
export const AnsweredBySomeoneElse: Story = {
  args: { unread: false, receipt: "Sam approved this first · 10:41" },
};

/** Nothing needs the viewer. */
export const Empty: Story = { render: () => <InboxEmpty /> };
