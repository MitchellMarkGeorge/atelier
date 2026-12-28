import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Welcome } from "./Welcome.tsx";

const meta = {
  title: "Onboarding/Welcome",
  component: Welcome,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The first screen anyone sees in the desktop app. It has nothing to decide: the name, a sentence and one button, with four pieces of work around them that are one story, and a field of diamonds behind. The pieces settle in once, in the story's order, and the field ripples slowly while the window is in front. With reduced motion everything is still. The pictures are hidden from screen readers.",
      },
    },
  },
  args: { onGetStarted: fn() },
} satisfies Meta<typeof Welcome>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At the window's usual size. Focus starts on the one button. */
export const Default: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 1200, height: 720 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(
      /Where software is\s*crafted together/,
    );
    // to a screen reader the page is a heading and a button
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
    await expect(canvas.getByRole("button", { name: "Get started" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onGetStarted).toHaveBeenCalled();
  },
};

/** A smaller window: the pieces move outward and are cut by its edge. */
export const Smaller: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 980, height: 640 }}>
        <Story />
      </div>
    ),
  ],
};

/** Below 900px the pieces go, and the field and the words stay. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 640, height: 640 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Nobody pays twice/)).not.toBeVisible();
  },
};
