import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { TimelineStep } from "../TimelineStep/index.ts";
import { CheckpointMarker, RolledBack } from "./CheckpointMarker.tsx";

const meta = {
  title: "Thread/CheckpointMarker",
  component: CheckpointMarker,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="wide">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Marks a point the session can return to. A checkpoint is saved before every prompt, and anyone can save a named one. A line directly under the prompt it was saved for: diamond (the only diamond in the product), number, "Roll back". After a rollback, everything between the checkpoint and the rollback stays in place inside a hatched band.',
      },
    },
  },
} satisfies Meta<typeof CheckpointMarker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Automatic: a hollow diamond, the number and Roll back. */
export const Automatic: Story = {
  args: { number: 2, time: "10:06", before: "your prompt", onRollBack: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("listitem", { name: "Checkpoint 2, before your prompt, 10:06" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Roll back to checkpoint 2" }));
    await expect(args.onRollBack).toHaveBeenCalledOnce();
  },
};

/** Target: a `warning` diamond with a halo while a rollback to it is proposed or running. */
export const Target: Story = { args: { number: 3, before: "Maya's prompt", variant: "target" } };

/** Named by a person: a filled diamond on its own line across the thread. */
export const Named: Story = {
  args: {
    number: 5,
    variant: "named",
    name: "Tests green",
    savedBy: "Jonas",
    time: "10:40",
    onRollBack: fn(),
  },
};

/** Unavailable: the runner no longer holds it. */
export const Unavailable: Story = { args: { number: 1, time: "09:48", unavailable: true } };

/** Brought in from Claude Code: no checkpoint was saved, so there is no action. */
export const NoAction: Story = { args: { number: 1, time: "09:48" } };

/** The rolled-back band: what was undone stays, marked, with a way back. */
export const Band: Story = {
  args: { number: 3 },
  render: () => (
    <RolledBack label="Rolled back by Sam · 10:21" onUndo={fn()}>
      <TimelineStep
        kind="change"
        verb="Edited"
        target="src/cart/EmptyCart.tsx"
        state="rolled-back"
      />
      <TimelineStep
        kind="change"
        verb="Edited"
        target="src/styles/buttons.css"
        state="rolled-back"
      />
      <TimelineStep
        kind="test"
        verb="Tested"
        target="pnpm test --filter cart"
        state="rolled-back"
      />
    </RolledBack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("group", { name: "Rolled back steps" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Undo rollback" })).toBeVisible();
  },
};
