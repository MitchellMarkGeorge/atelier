import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Icon } from "../Icon/index.ts";
import { Desktop, Phone } from "../Icon/icons.ts";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup.tsx";

const meta = {
  title: "Controls/ToggleGroup",
  component: ToggleGroup,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A segmented control for choosing one of two to four views of the same content: the detail level, which comments to show. One segment is always chosen and arrow keys move the choice. The choice is per person and never changes what others see. For more than four options use a Select.",
      },
    },
  },
} satisfies Meta<typeof ToggleGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DetailLevel: Story = {
  render: () => (
    <ToggleGroup aria-label="Detail level" defaultValue="steps">
      <ToggleGroupItem value="summary">Summary</ToggleGroupItem>
      <ToggleGroupItem value="steps">Steps</ToggleGroupItem>
      <ToggleGroupItem value="full">Full</ToggleGroupItem>
    </ToggleGroup>
  ),
};

export const CommentsToShow: Story = {
  render: () => (
    <ToggleGroup aria-label="Comments to show" defaultValue="open">
      <ToggleGroupItem value="open">Open</ToggleGroupItem>
      <ToggleGroupItem value="fixed">Fixed</ToggleGroupItem>
      <ToggleGroupItem value="resolved">Resolved</ToggleGroupItem>
    </ToggleGroup>
  ),
};

/** A segment with only an icon has an `aria-label`. */
export const IconsOnly: Story = {
  render: () => (
    <ToggleGroup aria-label="Viewport" defaultValue="desktop">
      <ToggleGroupItem value="desktop" aria-label="Desktop">
        <Icon icon={Desktop} />
      </ToggleGroupItem>
      <ToggleGroupItem value="phone" aria-label="Phone">
        <Icon icon={Phone} />
      </ToggleGroupItem>
    </ToggleGroup>
  ),
};

/** Tab reaches the chosen segment; arrow keys move the choice. */
export const Focus: Story = {
  render: () => (
    <ToggleGroup aria-label="Diff layout" defaultValue="unified">
      <ToggleGroupItem value="unified">Unified</ToggleGroupItem>
      <ToggleGroupItem value="split">Split</ToggleGroupItem>
    </ToggleGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("radio", { name: "Unified" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    const split = canvas.getByRole("radio", { name: "Split" });
    await expect(split).toHaveFocus();
    await expect(split).toBeChecked();
  },
};

export const Disabled: Story = {
  render: () => (
    <ToggleGroup aria-label="Detail level" defaultValue="summary" disabled>
      <ToggleGroupItem value="summary">Summary</ToggleGroupItem>
      <ToggleGroupItem value="steps">Steps</ToggleGroupItem>
      <ToggleGroupItem value="full">Full</ToggleGroupItem>
    </ToggleGroup>
  ),
};
