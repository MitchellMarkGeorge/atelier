import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { CatchUpSummary } from "./CatchUpSummary.tsx";

const actions = (
  <>
    <Button size="sm">Open the changes</Button>
    <Button variant="outline" size="sm">
      Read from the start
    </Button>
    <Button variant="ghost" size="sm">
      Show the 9 steps I missed
    </Button>
  </>
);

const meta = {
  title: "People/CatchUpSummary",
  component: CatchUpSummary,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 640 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "What a person sees first when they join a session that is under way: the goal, what has happened, and what is being asked of them. It is private to the reader and never enters the thread. Each part is two sentences at most, in plain language. The first action is the one thing they were asked to look at.",
      },
    },
  },
  args: {
    reader: "Maya",
    covers: "10:02 to 10:11",
    goal: "An empty state for the cart page and the mini-cart (SHOP-482).",
    soFar: "Claude built one empty state and used it in both places. Tests are not written yet.",
    asked: {
      by: { name: "Sam Okafor", presence: 1 },
      words: "does this empty state match the design?",
    },
    children: actions,
    onDismiss: fn(),
  },
} satisfies Meta<typeof CatchUpSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Ready. Focus goes to its heading, and Esc dismisses it. */
export const Ready: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole("heading", { name: "Catch-up for you, Maya" });
    await expect(heading).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(args.onDismiss).toHaveBeenCalled();
  },
};

/** Being written. */
export const Generating: Story = {
  args: { generating: true },
  render: ({ soFar: _soFar, ...args }) => <CatchUpSummary {...args} />,
};

/** Nothing was asked of them: that part is left out. */
export const NothingAsked: Story = {
  render: ({ asked: _asked, ...args }) => <CatchUpSummary {...args} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText("Asked of you")).toBeNull();
  },
};

/** Someone coming back: only what happened while they were away. */
export const ComingBack: Story = {
  args: {
    away: "40 min",
    covers: "10:31 to 11:11",
    soFar: "Claude wrote the tests and they pass. Jonas approved everything.",
  },
};

/** The runner is offline: what is known without it, and when the rest will come. */
export const RunnerOffline: Story = {
  args: {
    offline: {
      reason: "Sam’s MacBook is offline. Your catch-up will be here when it is back.",
      known:
        "Empty cart state. When the cart has no items, show the basket illustration and one action back to the shop.",
    },
  },
};

function Dismissing() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <CatchUpSummary
      reader="Maya"
      goal="An empty state for the cart page and the mini-cart."
      dismissed={dismissed}
      onDismiss={() => setDismissed(true)}
      onShow={() => setDismissed(false)}
    />
  );
}

/** Dismissed: one line at the top of the thread, which brings it back. */
export const Dismissed: Story = {
  render: () => <Dismissing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss catch-up" }));
    await userEvent.click(canvas.getByRole("button", { name: "Show your catch-up" }));
    await expect(canvas.getByRole("heading", { level: 2 })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("button", { name: "Show your catch-up" })).toBeVisible();
  },
};
