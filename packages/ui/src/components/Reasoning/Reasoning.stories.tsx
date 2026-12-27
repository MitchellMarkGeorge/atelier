import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import { Reasoning } from "./Reasoning.tsx";

const meta = {
  title: "Conversation/Reasoning",
  component: Reasoning,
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
          'The agent\'s thinking as a step: a row with the sparkle icon and the verb "Thinking" (live) or "Thought" (done), a short topic and the duration, over a body in `muted-foreground` prose with a left rule. It opens by itself while live and closes when the next step starts, unless the person opened it by hand. Streaming thought is not announced.',
      },
    },
  },
} satisfies Meta<typeof Reasoning>;

export default meta;
type Story = StoryObj<typeof meta>;

const thought =
  "The mini-cart renders in a popover, so the full illustration will not fit. A compact variant without the illustration keeps the same heading and link";

/** Open while the agent thinks; the text streams. */
export const Live: Story = {
  args: { live: true, durationMs: 6000, children: thought },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole("button", { name: /^Thinking/ });
    await expect(row).toHaveAttribute("aria-expanded", "true");
  },
};

/** Closed, one line. */
export const Done: Story = {
  args: { topic: "about the mini-cart layout", durationMs: 6000, children: `${thought}.` },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole("button", { name: /^Thought/ });
    await expect(row).toHaveAttribute("aria-expanded", "false");
  },
};

/** A click opens it. */
export const DoneOpen: Story = {
  args: Done.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^Thought/ }));
    await expect(canvas.getByText(/A compact variant/)).toBeVisible();
  },
};

/** Tab reaches the row, and Enter opens it. */
export const Keyboard: Story = {
  args: Done.args,
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole("button", { name: /^Thought/ });
    await userEvent.tab();
    await expect(row).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(row).toHaveAttribute("aria-expanded", "true");
  },
};

/** The provider redacted it: no body and no chevron, so it is not a button. */
export const Redacted: Story = {
  args: { durationMs: 6000 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
    await expect(canvas.getByText("Thought")).toBeVisible();
  },
};

function Stepping({ openedByHand }: { openedByHand: boolean }) {
  const [live, setLive] = useState(true);
  return (
    <>
      <Reasoning live={live} durationMs={6000} topic="about the mini-cart layout">
        {thought}
      </Reasoning>
      <div>
        <Button variant="outline" size="sm" onClick={() => setLive(false)}>
          {openedByHand ? "Next step, after a click" : "Next step"}
        </Button>
      </div>
    </>
  );
}

/** When the next step starts, it closes by itself. */
export const ClosesWhenDone: Story = {
  args: { durationMs: 6000 },
  render: () => <Stepping openedByHand={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Next step" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /^Thought/ })).toHaveAttribute(
        "aria-expanded",
        "false",
      ),
    );
  },
};

/** Unless the reader chose: closed and reopened by hand, it stays open. */
export const StaysOpenWhenChosen: Story = {
  args: { durationMs: 6000 },
  render: () => <Stepping openedByHand />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const row = canvas.getByRole("button", { name: /^Thinking/ });
    await userEvent.click(row);
    await userEvent.click(row);
    await userEvent.click(canvas.getByRole("button", { name: "Next step, after a click" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /^Thought/ })).toHaveAttribute(
        "aria-expanded",
        "true",
      ),
    );
  },
};
