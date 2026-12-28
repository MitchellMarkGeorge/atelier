import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { UsageReadout } from "./UsageReadout.tsx";

const meta = {
  title: "Status/UsageReadout",
  component: UsageReadout,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ display: "flex", alignItems: "flex-end", maxWidth: 360, minHeight: 400 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "How full the agent's context is, as a ring under the owner's composer. It opens to the tokens used and whose account pays. In a shared session it says who prompted how much, so that it is no surprise that every prompt runs on the owner's account; people are in the order they joined, and are not ranked. It shows a cost only when the provider or the owner's own prices give one, never an estimate.",
      },
    },
  },
  args: { context: 0.38, read: 71_000, cached: 52_000, written: 8000, turns: 4, onCompact: fn() },
} satisfies Meta<typeof UsageReadout>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = () => within(document.body);
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: /^Context \d+% used$/ }));
  await waitFor(() => expect(page().getByRole("dialog")).toBeVisible());
}

/** The ring. */
export const Ring: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Context 38% used" }),
    ).toBeVisible();
  },
};

/** Open: the tokens, and folding older turns into a summary. */
export const Open: Story = {
  play: async ({ args, canvasElement }) => {
    await open(canvasElement);
    await userEvent.click(page().getByRole("button", { name: "Compact the conversation" }));
    await expect(args.onCompact).toHaveBeenCalled();
  },
};

/** Above 80% the ring changes colour, and says what to do about it. */
export const NearlyFull: Story = {
  args: { context: 0.91 },
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole("button"));
    await waitFor(() =>
      expect(page().getByText("Nearly full. Compact the conversation")).toBeVisible(),
    );
  },
};

/** In a shared session: whose account pays, and who prompted how much. */
export const Shared: Story = {
  args: {
    context: 0.44,
    account: "Runs on Sam’s API key",
    people: [
      { name: "Sam Okafor", presence: 1, turns: 5, tokens: 121_000 },
      { name: "Maya Lindqvist", presence: 2, turns: 2, tokens: 44_000 },
      { name: "Noor Haddad", presence: 3, turns: 1, tokens: 19_000 },
    ],
    summaries: 12_000,
  },
  play: async ({ canvasElement }) => {
    await open(canvasElement);
    await expect(page().getByRole("row", { name: "Session 196k" })).toBeVisible();
  },
};

/** On a subscription: the plan's limits, when the agent reports them. */
export const PlanLimits: Story = {
  args: {
    account: "Runs on Sam’s Claude Max plan",
    limits: [
      { label: "These 5 hours", value: "62% used" },
      { label: "This week", value: "41% used · resets Monday" },
    ],
  },
  play: async ({ canvasElement }) => {
    await open(canvasElement);
  },
};

/** The provider reports a cost. */
export const WithACost: Story = {
  args: { cost: "$1.84", account: "Runs on Sam’s API key" },
  play: async ({ canvasElement }) => {
    await open(canvasElement);
  },
};

/** The agent does not say. */
export const Unavailable: Story = {
  render: () => <UsageReadout agent="Antigravity" />,
};
