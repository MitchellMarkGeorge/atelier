import type { Meta, StoryObj } from "@storybook/react-vite";
import { Separator } from "./Separator.tsx";
import styles from "./Separator.stories.module.css";

const meta = {
  title: "Layout/Separator",
  component: Separator,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A 1px line in `border`. Use it between regions and between the parts of a row; inside the thread prefer space to lines. The resize handle between the thread and the output pane arrives with the shell, and a region that scrolls is a ScrollArea.",
      },
    },
  },
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Between two blocks. */
export const Horizontal: Story = {
  render: () => (
    <div className={styles.stack}>
      <p>3 files changed</p>
      <Separator />
      <p>4 tests passed</p>
    </div>
  ),
};

/** Between the parts of a row. */
export const Vertical: Story = {
  render: () => (
    <div className={styles.row}>
      <span>3 files</span>
      <Separator orientation="vertical" />
      <span>4 tests</span>
      <Separator orientation="vertical" />
      <span>21k tokens</span>
    </div>
  ),
};

/** Between two regions, from edge to edge. */
export const BetweenRegions: Story = {
  render: () => (
    <div className={styles.panes}>
      <div className={styles.pane}>Thread</div>
      <Separator orientation="vertical" />
      <div className={styles.pane}>Output</div>
    </div>
  ),
};
