import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { Message, MessageBody } from "../Message/index.ts";
import { StartNotice } from "../StartNotice/index.ts";
import {
  BroughtIn,
  ImportSessions,
  ImportStatus,
  type FolderOfSessions,
} from "./ImportSessions.tsx";

const folders: FolderOfSessions[] = [
  {
    id: "storefront",
    name: "acme/storefront",
    path: "~/code/storefront",
    sessions: 14,
    lastUsed: "yesterday",
  },
  {
    id: "tokens",
    name: "acme/design-tokens",
    path: "~/code/design-tokens",
    sessions: 6,
    lastUsed: "4 days ago",
  },
  {
    id: "notes",
    name: "notes",
    path: "~/Documents/notes",
    sessions: 3,
    lastUsed: "11 days ago",
    noGit: true,
  },
];

const meta = {
  title: "Onboarding/ImportSessions",
  component: ImportSessions,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Brings in the sessions someone already has in Claude Code, so that the app holds their own work from the first minute. It is offered once, under the message box, and again in a project’s settings when there are newer ones. What was said and every step come along. Checkpoints from before do not. A session goes on where it stopped; when it cannot, the `SessionBanner` over the message box says why.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 560 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    open: true,
    program: "Claude Code",
    folders,
    keptFor: 30,
    onImport: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof ImportSessions>;

export default meta;
type Story = StoryObj<typeof meta>;

const choose = fn();
/** The offer, once, under the message box. With no sessions there is none. */
export const Offered: Story = {
  render: () => (
    <StartNotice
      facts={[
        {
          id: "import",
          title: "You have 23 Claude Code sessions on this computer",
          detail:
            "In 3 folders, from the last 30 days. Read them here, or carry on where you stopped.",
          actions: [
            { label: "Not now", onPress: fn() },
            { label: "Choose which", onPress: choose },
          ],
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Choose which" }));
    await expect(choose).toHaveBeenCalled();
  },
};

/** Every folder is ticked, and the button counts what is. */
export const Choosing: Story = {
  play: async ({ args }) => {
    const dialog = within(await screen.findByRole("dialog", { name: /Bring in your Claude Code/ }));
    const first = dialog.getByRole("checkbox", { name: /acme\/storefront.*14 sessions/ });
    await waitFor(() => expect(first).toHaveFocus());
    await expect(dialog.getByRole("button", { name: "Bring in 23 sessions" })).toBeEnabled();
    await userEvent.click(dialog.getByText("acme/storefront"));
    await userEvent.click(dialog.getByRole("button", { name: "Bring in 9 sessions" }));
    await expect(args.onImport).toHaveBeenCalledWith(["tokens", "notes"]);
  },
};

/** Nothing is ticked, so there is nothing to bring in. */
export const NoneChosen: Story = {
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"));
    for (const box of dialog.getAllByRole("checkbox")) await userEvent.click(box);
    await expect(dialog.getByRole("button", { name: "Bring in sessions" })).toBeDisabled();
  },
};

/** Many folders: the list scrolls, and the buttons stay. */
export const ManyFolders: Story = {
  args: {
    folders: Array.from({ length: 14 }, (_, index) => ({
      id: `folder-${index}`,
      name: `acme/service-${index + 1}`,
      path: `~/code/service-${index + 1}`,
      sessions: index + 1,
      lastUsed: index === 0 ? "today" : `${index + 1} days ago`,
    })),
  },
};

const stop = fn();
/** Reading them. Nothing waits for it. */
export const Reading: Story = {
  render: () => (
    <ImportStatus
      program="Claude Code"
      state={{ kind: "reading", done: 9, total: 23 }}
      onStop={stop}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Reading 9 of 23 sessions");
    await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
    await expect(stop).toHaveBeenCalled();
  },
};

/** One could not be read: which, and why. */
export const SomeCouldNotBeRead: Story = {
  render: () => (
    <ImportStatus
      program="Claude Code"
      state={{
        kind: "some-unread",
        brought: 22,
        unread: [
          { id: "a", name: "Try the new image CDN", reason: "Its file is cut off half way" },
        ],
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "See which" }));
    await expect(canvas.getByText("Its file is cut off half way")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Hide them" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};

/** The terminal was used again, as a project's settings say. */
export const NewerInTheTerminal: Story = {
  render: () => (
    <ImportStatus
      program="Claude Code"
      state={{ kind: "newer", sessions: 2, where: "acme/storefront" }}
    />
  ),
};

/** Where what came along ends. An old prompt has no checkpoint to roll back to. */
export const InTheConversation: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Message label="You said" align="end">
        <MessageBody>When a card payment fails, retry it before telling the customer.</MessageBody>
      </Message>
      <BroughtIn program="Claude Code" lastUsed="yesterday at 16:20" />
    </div>
  ),
};
