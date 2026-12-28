import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { ScrollArea } from "./ScrollArea.tsx";
import styles from "./ScrollArea.stories.module.css";

const meta = {
  title: "Layout/ScrollArea",
  component: ScrollArea,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A region that scrolls by itself. A 6px thumb in `foreground` at 25% lies over the content and shows while the region scrolls or is pointed at. The thread, the sidebar and the output pane scroll independently, and the page never scrolls. A scroll region takes keyboard focus and has a name.",
      },
    },
  },
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

const STEPS = [
  "Read src/cart/CartPage.tsx",
  "Read src/cart/MiniCart.tsx",
  "Searched for “empty” in src/cart",
  "Created src/cart/EmptyCart.tsx",
  "Edited src/cart/CartPage.tsx",
  "Edited src/cart/MiniCart.tsx",
  "Ran pnpm test --filter cart",
  "Read the test output",
  "Edited src/cart/EmptyCart.tsx",
  "Ran pnpm test --filter cart",
];

function Steps() {
  return (
    <ScrollArea aria-label="Steps" className={styles.area}>
      <ul className={styles.list}>
        {STEPS.map((step, index) => (
          // the same step can appear twice
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index}>{step}</li>
        ))}
      </ul>
    </ScrollArea>
  );
}

/** At rest the thumb is hidden. */
export const Rest: Story = { render: () => <Steps /> };

/** It takes focus, so arrow keys scroll it, and the ring is inside it. */
export const Focus: Story = {
  render: () => <Steps />,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("region", { name: "Steps" })).toHaveFocus();
  },
};

/** It moves up and down only: a sideways wheel or swipe does not shift the content. */
export const VerticalOnly: Story = {
  render: () => <Steps />,
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Steps" });
    await expect(getComputedStyle(region).overflowX).toBe("hidden");
    region.scrollTop = 40;
    await expect(region.scrollTop).toBe(40);
  },
};
