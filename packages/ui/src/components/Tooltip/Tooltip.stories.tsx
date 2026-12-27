import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { IconButton } from "../Button/index.ts";
import { Sidebar } from "../Icon/icons.ts";
import { Tooltip } from "./Tooltip.tsx";
import styles from "./Tooltip.stories.module.css";

const meta = {
  title: "Controls/Tooltip",
  component: Tooltip,
  tags: ["autodocs"],
  // every story shows its tooltip open; it sits above its trigger
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "Names an icon button, shows text that was truncated, or expands a state mark into a sentence. It opens after 500ms under the pointer and at once on keyboard focus, and closes on Esc, blur or when the pointer leaves. It never holds a control or anything essential: use a Popover for that. The trigger carries its own accessible name.",
      },
    },
  },
  args: { content: "Collapse sidebar", defaultOpen: true, children: <span /> },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An icon button's name, with its shortcut. `IconButton` brings the tooltip itself. */
export const OnAnIconButton: Story = {
  render: () => <IconButton icon={Sidebar} label="Collapse sidebar" keys="⌘B" />,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button")).toHaveFocus();
    await waitFor(() => expect(within(document.body).getByText("Collapse sidebar")).toBeVisible());
  },
};

/** Text that was cut short, in full. The trigger takes keyboard focus so the rest can be read. */
export const OnTruncatedText: Story = {
  args: { content: "Checkout: retry failed payment after 3DS timeout" },
  render: (args) => (
    <Tooltip {...args}>
      <span className={styles.truncated} tabIndex={0}>
        Checkout: retry failed payment after 3DS timeout
      </span>
    </Tooltip>
  ),
};

/** A state mark as a sentence. The word beside the mark is the state's name. */
export const OnAStateMark: Story = {
  args: { content: "Waiting for Sam to approve a push · 40s" },
  render: (args) => (
    <Tooltip {...args}>
      <span className={styles.status} tabIndex={0}>
        <span className={styles.dot} aria-hidden />
        Waiting
      </span>
    </Tooltip>
  ),
};

/** Esc closes it. */
export const ClosesOnEscape: Story = {
  args: { defaultOpen: false },
  render: () => <IconButton icon={Sidebar} label="Collapse sidebar" />,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button")).toHaveFocus();
    await waitFor(() => expect(within(document.body).getByText("Collapse sidebar")).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByText("Collapse sidebar")).not.toBeInTheDocument(),
    );
  },
};
