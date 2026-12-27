import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Subagents, type SubagentData } from "./Subagent.tsx";

const meta = {
  title: "Conversation/Subagent",
  component: Subagents,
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
          'Work the agent hands to others. In the thread, a group line ("3 subagents · 2 working, 1 done") that opens to a 28px row each: state dot, the task, what it is doing now, elapsed time, chevron. A subagent is called by its task: no avatar, no invented name, and no maker\'s mark, since it is the same agent doing part of its own work. The group is a button that says whether it is open; the rows are a list, each named by its task and state.',
      },
    },
  },
} satisfies Meta<typeof Subagents>;

export default meta;
type Story = StoryObj<typeof meta>;

const every: SubagentData[] = [
  {
    id: "checkout",
    task: "Check checkout",
    state: "working",
    detail: "Reading src/checkout/pay.ts",
    durationMs: 18_000,
  },
  { id: "subscriptions", task: "Check subscriptions", state: "waiting", durationMs: 42_000 },
  {
    id: "refunds",
    task: "Check refunds",
    state: "done",
    detail: "Two places, both have tests",
    durationMs: 48_000,
  },
  {
    id: "invoices",
    task: "Check invoices",
    state: "failed",
    detail: "Ran out of context",
    durationMs: 130_000,
  },
  { id: "gift-cards", task: "Check gift cards", state: "stopped", durationMs: 12_000 },
];

/** A row each, in every state: working, waiting for you, done, failed, stopped. */
export const EveryState: Story = {
  args: { subagents: every, onOpen: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", {
        name: "5 subagents · 1 working, 1 waiting for you, 1 done, 1 failed, 1 stopped",
      }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(5);
    await expect(
      canvas.getByRole("button", { name: /^Check invoices\s*, failed/ }),
    ).toHaveTextContent("Failed · Ran out of context");
    await expect(canvas.getByText("Stopped by you")).toBeVisible();
  },
};

/** The agent has replied, but two are still at work. */
export const Working: Story = {
  args: {
    subagents: [
      { ...every[0], id: "a", task: "Check checkout", state: "working", durationMs: 70_000 },
      {
        id: "b",
        task: "Check subscriptions",
        state: "working",
        detail: "Running pnpm test subscriptions",
        durationMs: 64_000,
      },
      { ...every[2], id: "c", task: "Check refunds", state: "done", durationMs: 48_000 },
    ],
    onOpen: fn(),
  },
};

/** A row opens the subagent's own tab. */
export const OpenOne: Story = {
  args: { subagents: every, onOpen: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^Check refunds/ }));
    await expect(args.onOpen).toHaveBeenCalledWith("refunds");
  },
};

const finished: SubagentData[] = [
  {
    id: "a",
    task: "Check checkout",
    state: "done",
    detail: "One place, tested",
    durationMs: 70_000,
  },
  {
    id: "b",
    task: "Check subscriptions",
    state: "done",
    detail: "Three places, one without a test",
    durationMs: 112_000,
  },
  {
    id: "c",
    task: "Check refunds",
    state: "done",
    detail: "Two places, both have tests",
    durationMs: 48_000,
  },
];

/** When all have ended, the group folds to one line with the total time. */
export const Finished: Story = {
  args: { subagents: finished, totalMs: 112_000 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("button", { name: "3 subagents finished · 1m 52s" });
    await expect(group).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("list")).not.toBeInTheDocument();
  },
};

/** The folded group opens again from the keyboard. */
export const FinishedOpened: Story = {
  args: { subagents: finished, totalMs: 112_000 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.getByText("Three places, one without a test")).toBeVisible();
  },
};

const many: SubagentData[] = Array.from({ length: 12 }, (_, index) => ({
  id: `area-${index + 1}`,
  task: `Check area ${index + 1}`,
  state: index < 2 ? "done" : "working",
  detail: index < 2 ? "Nothing to change" : `Reading src/area${index + 1}/index.ts`,
  durationMs: 20_000 + index * 3000,
}));

/** More than five: the first three working ones, then "Show 9 more". */
export const Many: Story = {
  args: { subagents: many, onOpen: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: /^Check area 3/ })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /^Check area 1\b/ })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Show 9 more" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(12);
  },
};

/** A subagent with its own: the thread still shows one level. */
export const Nested: Story = {
  args: {
    subagents: [
      {
        id: "payments",
        task: "Check payments",
        state: "working",
        detail: "Waiting for 2 subagents of its own",
        durationMs: 95_000,
      },
      every[2] ?? finished[0]!,
    ],
    onOpen: fn(),
  },
};
