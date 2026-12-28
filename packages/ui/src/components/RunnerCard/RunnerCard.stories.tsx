import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { DisconnectRunner, RunnerCard } from "./RunnerCard.tsx";

const meta = {
  title: "Settings/RunnerCard",
  component: RunnerCard,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A computer that sessions run on. Code and keys stay on it, so the card says what is running there, what it can run, and, when it is away, what still works. In the interface it is a computer and never a runner. Connecting another one with a code is not here: cloud and shared computers come after v1.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 480 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    name: "Sam’s MacBook",
    thisOne: true,
    state: { kind: "online" },
    agents: [
      { name: "Claude", installed: true },
      { name: "Codex", installed: false },
    ],
    repositories: ["acme/storefront", "acme/design-tokens"],
    version: "0.9.2",
    onUpdate: fn(),
    onPauseAll: fn(),
    onDisconnect: fn(),
    onHelp: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof RunnerCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Online: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Online");
    await expect(canvas.queryByRole("button", { name: "Pause all sessions" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Disconnect" }));
    await expect(args.onDisconnect).toHaveBeenCalled();
  },
};

const { onDisconnect: _, ...alone } = meta.args;
/** Without an account there is nothing to disconnect it from. */
export const OnItsOwn: Story = {
  render: () => <RunnerCard {...alone} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
  },
};

/** Sessions are at work on it. */
export const Working: Story = {
  args: { state: { kind: "busy", sessions: 2 } },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Pause all sessions" }),
    );
    await expect(args.onPauseAll).toHaveBeenCalled();
  },
};

/** Away: since when, and what still works. */
export const Offline: Story = {
  args: { thisOne: false, state: { kind: "offline", since: "14:02", queued: 2 } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/2 prompts are waiting/)).toBeVisible();
  },
};

export const UpdateReady: Story = {
  args: { update: "0.9.3" },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Update to 0.9.3" }));
    await expect(args.onUpdate).toHaveBeenCalled();
  },
};

export const Updating: Story = { args: { update: "0.9.3", updating: true } };

/** The person took its access away. */
export const Disconnected: Story = {
  args: { thisOne: false, state: { kind: "revoked", when: "on 19 Dec" } },
};

const disconnect = fn();
/** Disconnecting names the sessions that stop. */
export const Disconnecting: Story = {
  render: () => (
    <DisconnectRunner
      open
      name="Sam’s MacBook"
      sessions={["Empty cart state", "Retry failed payments"]}
      onDisconnect={disconnect}
    />
  ),
  play: async () => {
    const dialog = within(await screen.findByRole("alertdialog", { name: /^Disconnect Sam/ }));
    await expect(dialog.getByRole("list", { name: "2 sessions will stop" })).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Disconnect" }));
    await expect(disconnect).toHaveBeenCalled();
  },
};

/** Nothing is running, so nothing stops. */
export const DisconnectingWithNothingRunning: Story = {
  render: () => <DisconnectRunner open name="Sam’s MacBook" sessions={[]} />,
};
