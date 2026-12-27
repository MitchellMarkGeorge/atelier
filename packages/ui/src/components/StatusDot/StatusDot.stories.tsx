import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Row } from "../../storybook/layout.tsx";
import { StatusDot } from "./StatusDot.tsx";

const meta = {
  title: "Conversation/StatusDot",
  component: StatusDot,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "State as one 8px dot in one of five colours: `working`, `warning` while waiting for a person, `success`, `danger` and `idle`. The dots differ by colour alone, so the word always goes with them: beside the dot, or as its label where there is no room.",
      },
    },
  },
} satisfies Meta<typeof StatusDot>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The agent or a subagent is at work. */
export const Working: Story = {
  args: { state: "working" },
  render: (args) => (
    <Row>
      <StatusDot {...args} />
      Claude is working · 12s
    </Row>
  ),
};

/** Waiting for a person. */
export const Waiting: Story = {
  args: { state: "waiting" },
  render: (args) => (
    <Row>
      <StatusDot {...args} />
      Claude is waiting for you · 40s
    </Row>
  ),
};

/** Ended well. */
export const Done: Story = {
  args: { state: "done" },
  render: (args) => (
    <Row>
      <StatusDot {...args} />
      Claude is done
    </Row>
  ),
};

/** Ended badly. */
export const Failed: Story = {
  args: { state: "failed" },
  render: (args) => (
    <Row>
      <StatusDot {...args} />
      Failed · Ran out of context
    </Row>
  ),
};

/** Ready, paused or stopped. */
export const Idle: Story = {
  args: { state: "idle" },
  render: (args) => (
    <Row>
      <StatusDot {...args} />
      Paused by Sam
    </Row>
  ),
};

/** With no word beside it, the word is the dot's name. */
export const DotOnly: Story = {
  args: { state: "working", label: "The agent is editing this file" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "The agent is editing this file" }),
    ).toBeVisible();
  },
};
