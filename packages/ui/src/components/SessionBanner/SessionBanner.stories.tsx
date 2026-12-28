import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { SessionBanner, type BannerFact } from "./SessionBanner.tsx";

const offline: BannerFact = {
  kind: "offline",
  words:
    "Sam’s MacBook is offline. You can read, write and ask your own agent. 2 prompts will run when it is back.",
};
const signedOut: BannerFact = {
  kind: "account",
  words: "Claude Code is signed out. Sign in again and it goes on from here.",
  actions: (
    <>
      <Button size="sm">Sign in with Claude Code</Button>
      <Button variant="outline" size="sm">
        Use an API key
      </Button>
    </>
  ),
};

const meta = {
  title: "Status/SessionBanner",
  component: SessionBanner,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ position: "relative", maxWidth: 560 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "One line above the composer when something the session depends on is not there. It states the fact, then what the person can still do. One shows at a time, by how serious it is: offline, stuck, account, reconnecting, trust. It cannot be dismissed, and leaves by itself when its cause does.",
      },
    },
  },
  args: { facts: [offline] },
} satisfies Meta<typeof SessionBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The computer with the files is offline: what still works, and what waits. */
export const RunnerOffline: Story = {};

/** The agent is signed out: the owner can sign in, or use a key. */
export const SignedOut: Story = { args: { facts: [signedOut] } };

/** Everyone else sees who has to. */
export const SignedOutForOthers: Story = {
  args: { facts: [{ kind: "account", words: "Sam needs to sign in to Claude Code." }] },
};

const stuck = (words: string, action: string): Story => ({
  args: {
    facts: [
      {
        kind: "stuck",
        words,
        actions: (
          <Button variant="outline" size="sm">
            {action}
          </Button>
        ),
      },
    ],
  },
});

/** Brought in from the terminal, and still open there. */
export const OpenInATerminalToo: Story = stuck(
  "This session is open in a terminal. Close it there first, or it would split in two.",
  "Check again",
);

/** Its folder is somewhere else now. */
export const FolderHasMoved: Story = stuck(
  "~/code/storefront is not there any more. You can read this. To carry on, say where it went.",
  "Find it",
);

/** The agent's own copy is gone, and Atelier's is not. */
export const AgentHasForgotten: Story = stuck(
  "Claude no longer remembers this one. You can read it, or start a new session from a summary.",
  "Start from it",
);

/** The connection is coming back. It says nothing for the first five seconds. */
export const Reconnecting: Story = {
  args: { facts: [{ kind: "reconnecting", words: "Reconnecting…" }], reconnectingAfter: 200 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Reconnecting…")).toBeNull();
    await waitFor(() => expect(canvas.getByText("Reconnecting…")).toBeVisible());
  },
};

/** What the viewer can do here. */
export const Trust: Story = {
  args: {
    facts: [{ kind: "trust", words: "You can read, write and suggest. Sam directs Claude here." }],
  },
};

function Changing() {
  const [facts, setFacts] = useState<BannerFact[]>([signedOut, offline]);
  return (
    <>
      <SessionBanner facts={facts} />
      <Button size="sm" onClick={() => setFacts(facts.slice(0, -1))}>
        Clear the first cause
      </Button>
    </>
  );
}

/** Two at once: the more serious one shows. When the computer is back, that is said once. */
export const TheMostSerious: Story = {
  render: () => <Changing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const banner = canvas.getByRole("status");
    await expect(banner).toHaveTextContent("Sam’s MacBook is offline");
    const clear = canvas.getByRole("button", { name: "Clear the first cause" });
    await userEvent.click(clear);
    await expect(banner).toHaveTextContent("Claude Code is signed out");
    await userEvent.click(clear);
    await waitFor(() => expect(banner).toHaveTextContent("Back online"));
  },
};
