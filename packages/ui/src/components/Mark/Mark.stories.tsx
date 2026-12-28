import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Row } from "../../storybook/layout.tsx";
import { Mark } from "./Mark.tsx";

const meta = {
  title: "Onboarding/Mark",
  component: Mark,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Atelier's mark, in ink: two halves that meet round a diamond, which is the shape of a checkpoint. Once setup is over, Home is the one place in the desktop window that always shows it.",
      },
    },
  },
} satisfies Meta<typeof Mark>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On its own it has a name. */
export const Named: Story = {
  args: { size: 32, label: "Atelier" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("img", { name: "Atelier" })).toBeVisible();
  },
};

/** 16px, 26px on the welcome, and 32px on Home and the setup screens. */
export const Sizes: Story = {
  render: () => (
    <Row>
      <Mark />
      <Mark size={26} />
      <Mark size={32} />
    </Row>
  ),
};
