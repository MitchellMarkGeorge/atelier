import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/index.ts";
import { Column } from "../../storybook/layout.tsx";
import { Progress, Skeleton, Spinner } from "./Skeleton.tsx";
import styles from "./Skeleton.stories.module.css";

const meta = {
  title: "Layout/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="card">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Three ways to say "not yet", chosen by what is known. A Skeleton is for content whose shape is known: blocks on `muted` at the size of what will replace them, pulsing slowly, shown only after 200ms. A Spinner is for a short action with no known length, always beside words that say what is happening. A Progress bar is for work with a known length. The agent working is none of these: it is the working mark and the live step.',
      },
    },
  },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A thread on its way: the region is `aria-busy`, and the blocks are hidden from screen readers. */
export const ThreadLoading: Story = {
  render: () => (
    <div className={styles.thread} role="region" aria-label="Conversation" aria-busy="true">
      <div className={styles.row}>
        <Skeleton className={styles.avatar} />
        <Skeleton className={styles.name} />
      </div>
      <Skeleton className={styles.message} />
      <Skeleton className={styles.line} style={{ width: "70%" }} />
      <Skeleton className={styles.line} style={{ width: "55%" }} />
    </div>
  ),
};

/** With reduced motion the pulse stops and the blocks stay. */
export const ReducedMotion: Story = {
  ...ThreadLoading,
  globals: { motion: "reduce" },
};

/** A spinner, beside the words that say what is happening. */
export const SpinnerWithWords: Story = {
  render: () => <Spinner>Starting the runner…</Spinner>,
};

/** In a button, `busy` shows the same spinner. */
export const BusyButton: Story = {
  render: () => (
    <div>
      <Button variant="outline" busy>
        Checking key
      </Button>
    </div>
  ),
};

/** Work with a known length: a 4px bar, its label and a percentage. */
export const ProgressBar: Story = {
  render: () => <Progress label="Cloning acme/storefront" value={64} />,
};

export const ProgressDone: Story = {
  render: () => <Progress label="Cloning acme/storefront" value={100} />,
};
