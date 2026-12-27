import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import { Markdown } from "../Markdown/index.ts";
import {
  Plan,
  PlanChecklist,
  PlanProposal,
  PlanSteps,
  planProgress,
  type PlanItem,
  type PlanStep,
} from "./Plan.tsx";
import styles from "./Plan.stories.module.css";

const meta = {
  title: "Conversation/Plan",
  component: Plan,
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
          "The agent's own list of what it intends to do, and where it is in it. One line above the composer while a turn runs, which opens to the checklist; a card above the composer when the agent proposes a plan and waits; and the Plan tab of the output pane. Checklist rows: done (check, `muted-foreground`), current (dot, medium weight), to do (dashed circle). This is the agent's list, not the people's queue.",
      },
    },
  },
} satisfies Meta<typeof Plan>;

export default meta;
type Story = StoryObj<typeof meta>;

const items: PlanItem[] = [
  { id: "1", text: "Add EmptyCart component", status: "done" },
  { id: "2", text: "Use it on the cart page", status: "done" },
  { id: "3", text: "Use it in the mini-cart", status: "current" },
  { id: "4", text: "Write tests for both", status: "todo" },
  { id: "5", text: "Run the cart suite", status: "todo" },
];

const steps: PlanStep[] = [
  { id: "1", text: "Add a compact variant", files: ["src/cart/EmptyCart.tsx"] },
  { id: "2", text: "Render it when the mini-cart has no items", files: ["src/cart/MiniCart.tsx"] },
  { id: "3", text: "Update the failing test", files: ["src/cart/MiniCart.test.tsx"] },
];

const longSteps: PlanStep[] = [
  ...steps,
  { id: "4", text: "Move the wording into the copy file", files: ["src/copy/cart.ts"] },
  { id: "5", text: "Link the button through the router", files: ["src/cart/EmptyCart.tsx"] },
  { id: "6", text: "Match the spacing in the design", files: ["src/cart/cart.css"] },
  { id: "7", text: "Test the cart page", files: ["src/cart/CartPage.test.tsx"] },
  { id: "8", text: "Test the mini-cart", files: ["src/cart/MiniCart.test.tsx"] },
  { id: "9", text: "Add a line to the changelog", files: ["CHANGELOG.md"] },
];

/** Collapsed to one line: the progress, then the current step. */
export const Collapsed: Story = {
  args: { items },
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole("button", { name: /^Plan · 2 of 5 done/ });
    await expect(bar).toHaveAttribute("aria-expanded", "false");
    await expect(bar).toHaveTextContent("Use it in the mini-cart");
  },
};

/** Open: the checklist, each row saying its state in words. */
export const Open: Story = {
  args: { items, defaultOpen: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByRole("list", { name: "Plan" })).toBeVisible());
    await expect(canvas.getAllByRole("listitem")).toHaveLength(5);
    await expect(canvas.getByText(", in progress")).toBeInTheDocument();
  },
};

/** Enter opens the line. */
export const Keyboard: Story = {
  args: { items },
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole("button", { name: /^Plan/ });
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(bar).toHaveAttribute("aria-expanded", "true"));
  },
};

/** Held shut while the output pane shows the plan or a request is open. */
export const HeldShut: Story = { args: { items, open: false } };

function Changing() {
  const [changed, setChanged] = useState(false);
  const next: PlanItem[] = changed
    ? [
        ...items.slice(0, 3),
        { id: "4", text: "Write a test for the compact variant", status: "todo", changed: true },
        { id: "6", text: "Update the snapshot", status: "todo", changed: true },
        { id: "5", text: "Run the cart suite", status: "todo" },
      ]
    : items;
  return (
    <>
      <Plan items={next} defaultOpen />
      <div>
        <Button variant="outline" size="sm" onClick={() => setChanged(true)}>
          Change the plan
        </Button>
      </div>
    </>
  );
}

/** The plan changed mid-turn: the changed rows flash once on `agent-subtle`. */
export const Changed: Story = {
  args: { items },
  render: () => <Changing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Change the plan" }));
    await expect(canvas.getByText("Update the snapshot")).toBeVisible();
    await expect(canvas.getByRole("button", { name: /^Plan · 2 of 6 done/ })).toBeVisible();
  },
};

/** A proposal, waiting above the composer. */
export const Proposed: Story = {
  args: { items },
  render: () => (
    <PlanProposal
      title="Claude proposes a plan"
      steps={steps}
      onRun={fn()}
      onRevise={fn()}
      onEdit={fn()}
      then={
        <Button variant="ghost" size="sm">
          Allow edits
        </Button>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "Claude proposes a plan" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Run this plan" })).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
  },
};

/** A long proposal: the title gains the number of steps, and the steps scroll. */
export const ProposedLong: Story = {
  args: { items },
  render: () => (
    <PlanProposal
      title="Claude proposes a plan"
      steps={longSteps}
      onRun={fn()}
      onRevise={fn()}
      onEdit={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("9 steps")).toBeVisible();
    await expect(canvas.getByRole("region", { name: "Steps" })).toHaveAttribute("tabindex", "0");
  },
};

/** The Plan tab while the agent waits: the proposal in full. */
export const TabProposal: Story = {
  args: { items },
  render: () => (
    <div className={styles.tab}>
      <div className={styles.heading}>
        <h2 className={styles.title}>Empty state in the mini-cart</h2>
        <span className={styles.meta}>Proposed 10:06 · 3 steps</span>
      </div>
      <Markdown>
        The popover is narrow, so the full illustration will not fit. A compact variant keeps the
        heading and the link.
      </Markdown>
      <PlanSteps steps={steps} />
      <Markdown>{"**Left out**\n\nThe wishlist, which has its own empty state."}</Markdown>
    </div>
  ),
};

/** The Plan tab while the agent works: the checklist. */
export const TabProgress: Story = {
  args: { items },
  render: (args) => (
    <div className={styles.tab}>
      <div className={styles.heading}>
        <h2 className={styles.title}>Plan for this turn</h2>
        <span className={styles.meta}>{planProgress(args.items)}</span>
      </div>
      <PlanChecklist items={args.items} aria-label="Plan for this turn" />
    </div>
  ),
};
