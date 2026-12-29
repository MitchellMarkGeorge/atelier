import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { UpdateRow, type UpdateState } from "./UpdateRow.tsx";

const ready = {
  kind: "ready",
  version: "1.9",
  current: "1.8.2",
  changes: ["Search inside a long thread", "Sessions open faster"],
} satisfies UpdateState;

const meta = {
  title: "Shell/UpdateRow",
  component: UpdateRow,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ display: "flex", alignItems: "flex-end", height: 380 }}>
        <div style={{ width: 252 }}>
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "An update, as one row over the account in the sidebar. It is there only while there is something to say. It never restarts by itself: it says what is running, and waits for it unless the person says otherwise.",
      },
    },
  },
  args: {
    update: ready,
    onRestart: fn(),
    onUpdateAfterTurns: fn(),
    onCancel: fn(),
    onFix: fn(),
    onSeeReport: fn(),
    onSeeChanges: fn(),
  },
} satisfies Meta<typeof UpdateRow>;

export default meta;
type Story = StoryObj<typeof meta>;
const opens =
  (label: string): NonNullable<Story["play"]> =>
  async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: label }));
    const card = await screen.findByRole("dialog");
    // once focus is in it, it has settled
    await waitFor(() => expect(card.contains(document.activeElement)).toBe(true));
  };

/** Nothing is running, so it can be done now. */
export const Ready: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Atelier 1.9 is ready");
    await userEvent.click(canvas.getByRole("button", { name: "Update" }));
    const card = within(await screen.findByRole("dialog", { name: "Atelier 1.9" }));
    await userEvent.click(card.getByRole("button", { name: "Restart and update" }));
    await expect(args.onRestart).toHaveBeenCalled();
  },
};

/** Sessions are at work: waiting for them is the first choice. */
export const WhileSessionsWork: Story = {
  args: {
    update: {
      ...ready,
      sessions: [
        { id: "a", title: "Retry failed payments", state: "working", detail: "1m 12s" },
        { id: "b", title: "Debounce search suggestions", state: "working", detail: "18s" },
        { id: "c", title: "Image CDN spike", state: "waiting", detail: "asks to run a command" },
      ],
    },
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Update" }));
    const card = within(await screen.findByRole("dialog"));
    await expect(card.getByRole("button", { name: "Restart now" })).toBeInTheDocument();
    await userEvent.click(card.getByRole("button", { name: "Update when both end" }));
    await expect(args.onUpdateAfterTurns).toHaveBeenCalled();
  },
};

/** After choosing to wait. */
export const Waiting: Story = {
  args: { update: { kind: "after-turns", turns: 1 } },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Cancel the update" }));
    await expect(args.onCancel).toHaveBeenCalled();
  },
};

export const NotInstalled: Story = {
  args: {
    update: {
      kind: "not-installed",
      version: "1.9",
      why: "Atelier is open from the Downloads folder, where it cannot replace itself. Move it to Applications and it updates on its own.",
      fix: "Move and reopen",
    },
  },
  play: opens("See why"),
};

/** The new version did not start, so the old one is back. */
export const WentBack: Story = {
  args: { update: { kind: "went-back", version: "1.9", current: "1.8.2" } },
  play: opens("See why"),
};

/** On Linux, when a package manager installed it. */
export const PackageManager: Story = {
  args: {
    update: {
      kind: "package-manager",
      version: "1.9",
      manager: "apt",
      command: "sudo apt install --only-upgrade atelier",
    },
  },
  play: opens("Update"),
};

/** In a browser. What is being written is kept. */
export const InABrowser: Story = {
  args: { update: { kind: "web" } },
};
