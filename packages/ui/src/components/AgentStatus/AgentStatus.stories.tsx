import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { AgentStatus, type AgentState } from "./AgentStatus.tsx";

const meta = {
  title: "Status/AgentStatus",
  component: AgentStatus,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What the agent is doing, in one line at the end of the thread. It is always there. The outline around the square turns a quarter and breathes while the agent works: it is the only motion in the app that loops, and it is still under reduced motion, where the words and the time say the same.",
      },
    },
  },
  args: { agent: "Claude", state: { kind: "working" }, elapsed: "12s" },
} satisfies Meta<typeof AgentStatus>;

export default meta;
type Story = StoryObj<typeof meta>;
const as = (state: AgentState, elapsed?: string): Story => ({
  args: { state, ...(elapsed === undefined ? {} : { elapsed }) },
});
// a state that is not counted has no time
const still = (state: AgentState): Story => ({
  render: () => <AgentStatus agent="Claude" state={state} />,
});

/** The seconds are beside the words and not in them, so a screen reader is not told each one. */
export const Working: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent(/^Claude is working$/);
    await expect(canvas.getByText("12s")).toBeVisible();
  },
};

/** In a shared session: whose prompt it is. */
export const WorkingForSomeone: Story = as({ kind: "working", for: "Maya" }, "12s");

export const WaitingForSubagents: Story = as({ kind: "subagents", count: 2 }, "1m 10s");

/** It needs the viewer. Only this one is amber, and it is announced at once. */
export const WaitingForYou: Story = {
  ...as({ kind: "waiting" }, "40s"),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveAttribute(
      "aria-live",
      "assertive",
    );
  },
};

/** The same, for everyone else. */
export const WaitingForTheOwner: Story = as({ kind: "waiting", on: "Sam" }, "40s");

export const Done: Story = still({ kind: "done" });
export const Ready: Story = still({ kind: "idle" });
export const PausedBySomeone: Story = still({ kind: "paused", by: "Sam" });
export const PausedUntilTheComputerIsBack: Story = still({
  kind: "paused",
  until: "Sam’s MacBook is back",
});
