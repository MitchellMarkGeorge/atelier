import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { RollbackConfirm, RollbackImpossible, type RollbackEffect } from "./RollbackConfirm.tsx";

const both: RollbackEffect = {
  description: "This takes back the secondary button and its new label, from 10:14.",
  goesBack: [
    {
      kind: "files",
      text: "2 files return to 10:13: EmptyCart.tsx and buttons.css, 54 lines added and 33 removed",
    },
    { kind: "memory", text: "Claude forgets 1 turn: Maya’s prompt, and what it changed after #3" },
  ],
  stays: [
    { kind: "kept", text: "The 3 steps stay in the thread, marked as rolled back" },
    { kind: "kept", text: "You can undo this: Atelier saves where you are now as #4" },
  ],
};
const chat: RollbackEffect = {
  description: "Claude goes back to 10:13. The code does not change.",
  goesBack: [
    { kind: "memory", text: "Claude forgets the last turn, but is told which files changed" },
  ],
  stays: [
    { kind: "files", text: "All the code, with the 2 files that turn changed" },
    { kind: "kept", text: "The rolled-back turn stays in the thread, marked" },
    { kind: "kept", text: "You can undo this: Atelier saves where you are now as #4" },
  ],
};

const meta = {
  title: "Safety/RollbackConfirm",
  component: RollbackConfirm,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ minHeight: 560 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Confirms a rollback, and says plainly what goes back, what the agent forgets, what stays, and what cannot be undone. It always opens on Code and chat; Chat only takes back what the agent remembers and leaves the code. The button repeats the action and its target. Focus starts on Keep everything, and Esc does the same.",
      },
    },
  },
  args: { open: true, checkpoint: "#3", both, chat, onConfirm: fn(), onKeep: fn() },
} satisfies Meta<typeof RollbackConfirm>;

export default meta;
type Story = StoryObj<typeof meta>;

const dialog = () => within(document.body).findByRole("alertdialog");

/** Your own rollback. Choosing Chat only changes the rest of the dialog. */
export const Ready: Story = {
  play: async ({ args }) => {
    const ask = await dialog();
    await expect(ask).toHaveAccessibleName("Roll back to #3?");
    await waitFor(() =>
      expect(within(ask).getByRole("button", { name: "Keep everything" })).toHaveFocus(),
    );
    await userEvent.keyboard("{Escape}");
    await expect(args.onKeep).toHaveBeenCalledTimes(1);
    await userEvent.click(within(ask).getByRole("radio", { name: "Chat only" }));
    await expect(ask).toHaveAccessibleDescription(/The code does not change/);
    await userEvent.click(within(ask).getByRole("button", { name: "Roll back the chat" }));
    await expect(args.onConfirm).toHaveBeenCalledWith({ chatOnly: true, also: [] });
    await userEvent.click(within(ask).getByRole("radio", { name: "Code and chat" }));
    await userEvent.click(within(ask).getByRole("button", { name: "Roll back to #3" }));
    await expect(args.onConfirm).toHaveBeenLastCalledWith({ chatOnly: false, also: [] });
  },
};

/** Chat only, as it reads. */
export const ChatOnly: Story = {
  play: async () => {
    await userEvent.click(within(await dialog()).getByRole("radio", { name: "Chat only" }));
  },
};

/** Someone proposed it, and the owner decides. */
export const Proposed: Story = {
  args: { proposer: { name: "Maya Lindqvist", presence: 2, time: "10:20" } },
};

/** The proposer sees that it waits, and can take it back. */
export const WaitingForTheOwner: Story = {
  args: {
    proposer: { name: "Maya Lindqvist", presence: 2, time: "10:20" },
    waitingFor: "Sam",
    onWithdraw: fn(),
  },
  play: async ({ args }) => {
    const ask = await dialog();
    await expect(within(ask).getByRole("status")).toHaveTextContent("Waiting for Sam to confirm");
    await expect(within(ask).queryByRole("button", { name: /Roll back/ })).toBeNull();
    await userEvent.click(within(ask).getByRole("button", { name: "Withdraw proposal" }));
    await expect(args.onWithdraw).toHaveBeenCalled();
  },
};

/** Things left the computer after the checkpoint. They are listed, and not undone. */
export const OutsideEffects: Story = {
  args: {
    notUndone: ["The push to origin at 10:16", "The message to #storefront at 10:17"],
  },
  play: async () => {
    await expect(within(await dialog()).getByText("The push to origin at 10:16")).toBeVisible();
  },
};

/** A separate change made since stays, unless it is ticked. */
export const SeparateChanges: Story = {
  args: {
    checkpoint: "#2",
    both: {
      description: "This takes back the longer wait between tries, from 10:20.",
      goesBack: [
        { kind: "pullRequest", text: "#483 Retry failed card payments, 2 files" },
        { kind: "pullRequest", text: "#484 Say when a card is being retried, built on #483" },
        { kind: "memory", text: "Claude forgets what came after #1, but knows about #491" },
      ],
      stays: [
        { kind: "kept", text: "#491 Update eslint, because it is a separate change" },
        { kind: "kept", text: "What is on GitHub, until you push again" },
      ],
    },
    separate: [{ id: "491", label: "Roll back #491 Update eslint too" }],
  },
  play: async ({ args }) => {
    const ask = await dialog();
    const box = within(ask).getByRole("checkbox", { name: "Roll back #491 Update eslint too" });
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await userEvent.click(within(ask).getByRole("button", { name: "Roll back to #2" }));
    await expect(args.onConfirm).toHaveBeenCalledWith({ chatOnly: false, also: ["491"] });
  },
};

/** The agent cannot rewind its memory, so Chat only cannot be chosen, and it says why. */
export const AgentCannotRewind: Story = {
  args: {
    chatOnlyUnavailable: "Codex cannot forget one turn. It starts again with the earlier ones.",
  },
  play: async () => {
    await expect(within(await dialog()).getByRole("radio", { name: "Chat only" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
};

/** Without git the code cannot go back, so there is no choice to make. */
export const WithoutGit: Story = {
  render: ({ both: _both, ...args }) => (
    <RollbackConfirm
      {...args}
      chat={{
        ...chat,
        description: "This folder does not use git, so only the chat goes back.",
      }}
    />
  ),
  play: async () => {
    const ask = await dialog();
    await expect(within(ask).queryByRole("radio")).toBeNull();
    await expect(within(ask).getByRole("button", { name: "Roll back the chat" })).toBeVisible();
  },
};

/** It is being done: the dialog stays, and neither button nor Esc closes it. */
export const Applying: Story = {
  args: { applying: true },
  play: async ({ args }) => {
    const ask = await dialog();
    await expect(within(ask).getByRole("button", { name: "Rolling back" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await userEvent.keyboard("{Escape}");
    await expect(args.onKeep).not.toHaveBeenCalled();
  },
};

/** It failed, and nothing changed. */
export const RollbackFailed: Story = {
  args: { error: "EmptyCart.tsx is open in another program that has locked it." },
  play: async () => {
    const ask = await dialog();
    await expect(within(ask).getByRole("alert")).toHaveTextContent("Nothing was rolled back");
    await expect(within(ask).getByRole("button", { name: "Try again" })).toBeVisible();
  },
};

/** Taking a rollback back: the same layout, in reverse. */
export const UndoingARollback: Story = {
  args: {
    undo: true,
    both: {
      description: "This brings back what came after #3.",
      goesBack: [
        { kind: "files", text: "2 files return to 10:20: EmptyCart.tsx and buttons.css" },
        { kind: "memory", text: "Claude remembers Maya’s prompt again" },
      ],
      stays: [{ kind: "kept", text: "What you changed yourself since" }],
    },
  },
  play: async () => {
    await expect(await dialog()).toHaveAccessibleName("Undo the rollback to #3?");
  },
};

/** One repository cannot go back, so none does, and it offers the nearest checkpoint that works. */
export const OneRepositoryCannot: Story = {
  render: () => (
    <RollbackImpossible
      open
      description="acme/storefront cannot go back to #2, so acme/payments-api was left as it is too."
      reason="Checkpoint #2 is missing from acme/storefront. A clean-up in git removed it."
      nearest={{
        checkpoint: "#1",
        about: "#1 is there in both. It returns to 10:02, before the first prompt.",
      }}
      onRollBack={fn()}
      onKeep={fn()}
    />
  ),
  play: async () => {
    const ask = await dialog();
    await expect(ask).toHaveAccessibleName("Nothing was rolled back");
    await expect(within(ask).getByRole("button", { name: "Roll back to #1" })).toBeVisible();
  },
};
