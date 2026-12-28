import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Frame } from "../../storybook/layout.tsx";
import { AvatarStack } from "../Avatar/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import {
  Back,
  Forward,
  Leave,
  MarkReady,
  OnlyYou,
  RequestReview,
  Share,
  Sidebar,
} from "../Icon/icons.ts";
import {
  TopBar,
  TopBarBranch,
  TopBarHeading,
  TopBarSpacer,
  TopBarTitle,
  TopBarWindowButtons,
} from "./TopBar.tsx";

const meta = {
  title: "Shell/TopBar",
  component: TopBar,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Frame>
        <Story />
      </Frame>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The strip at the top of a sheet: 44px, with a hairline under it. On the conversation it holds the session's title, which is one button that opens the session menu, the branch, then the people and Share, Request review and Mark ready as icon buttons whose tooltips say what is true as well as what they do. A Settings page uses the strip for its name and Home leaves it empty. In the desktop app the empty part moves the window, and at least 64px of it always stays. This is a first version: moving the branch and the actions into the title menu when the strip runs short comes with the session shell.",
      },
    },
  },
} satisfies Meta<typeof TopBar>;

export default meta;
type Story = StoryObj<typeof meta>;

const people = [
  { name: "Sam Okafor", presence: 1 },
  { name: "Maya Lindqvist", presence: 2 },
  { name: "Noor Haddad", presence: 3, away: true },
] as const;

function Title({ children = "Empty cart state" }: { children?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<TopBarTitle>{children}</TopBarTitle>} />
      <DropdownMenuContent align="start">
        <DropdownMenuItem>Pin</DropdownMenuItem>
        <DropdownMenuItem>Rename</DropdownMenuItem>
        <DropdownMenuItem>Share</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Copy branch name</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Archive</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Alone: Share shows a lock, and there is no people stack and no Request review. */
export const Alone: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch>feat/empty-cart</TopBarBranch>
      <TopBarSpacer />
      <IconButton icon={OnlyYou} label="Share, only you for now" />
      <IconButton icon={MarkReady} label="Mark ready" />
    </TopBar>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Empty cart state");
    await expect(canvas.getByText(/Branch:/)).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Empty cart state" }));
    const menu = await within(document.body).findByRole("menu");
    await waitFor(() =>
      expect(within(menu).getByRole("menuitem", { name: "Rename" })).toBeVisible(),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
  },
};

/** Shared, the owner's view: the people, and Share shows people. */
export const Shared: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch>feat/empty-cart</TopBarBranch>
      <TopBarSpacer />
      <AvatarStack people={people} />
      <IconButton icon={Share} label="Share, 3 people here" />
      <IconButton icon={RequestReview} label="Request review" />
      <IconButton icon={MarkReady} label="Mark ready" />
    </TopBar>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("list", { name: "In this session" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Share, 3 people here" })).toBeVisible();
  },
};

/** A guest: Leave in place of Share, and no Mark ready. */
export const Guest: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch>feat/empty-cart</TopBarBranch>
      <TopBarSpacer />
      <AvatarStack people={people} />
      <IconButton icon={Leave} label="Leave session" />
    </TopBar>
  ),
};

/** A reviewer's conversation: the people and nothing else. The verdict is on the panel's strip. */
export const Reviewing: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch>feat/empty-cart</TopBarBranch>
      <TopBarSpacer />
      <AvatarStack people={people} />
    </TopBar>
  ),
};

/** The agent works in the person's own folder: the badge has a folder icon and says so. */
export const OwnFolder: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch kind="folder">main</TopBarBranch>
      <TopBarSpacer />
    </TopBar>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/Branch, in your own folder:/),
    ).toBeInTheDocument();
  },
};

/** The agent carries on with a pull request. */
export const OnAPullRequest: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch kind="pullRequest">fix/checkout-total</TopBarBranch>
      <TopBarSpacer />
    </TopBar>
  ),
};

const openRepositories = fn();
const pressWindowButton = fn();

/** Several repositories: the badge is a button that opens the list of them. */
export const SeveralRepositories: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarBranch onClick={openRepositories}>2 repositories</TopBarBranch>
      <TopBarSpacer />
    </TopBar>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /2 repositories/ }));
    await expect(openRepositories).toHaveBeenCalled();
  },
};

/** With the sidebar hidden, the toggle, Back and Forward come before the title. */
export const SidebarHidden: Story = {
  render: () => (
    <TopBar>
      <IconButton icon={Sidebar} label="Show sidebar" keys="⌘B" aria-expanded={false} />
      <IconButton icon={Back} label="Back" />
      <IconButton icon={Forward} label="Forward" disabled />
      <Title />
      <TopBarBranch>feat/empty-cart</TopBarBranch>
      <TopBarSpacer />
      <IconButton icon={OnlyYou} label="Share, only you for now" />
      <IconButton icon={MarkReady} label="Mark ready" />
    </TopBar>
  ),
};

function Renamable() {
  const [title, setTitle] = useState("Empty cart state");
  return (
    <TopBar>
      <TopBarTitle onRename={setTitle}>{title}</TopBarTitle>
      <TopBarBranch>feat/empty-cart</TopBarBranch>
      <TopBarSpacer />
    </TopBar>
  );
}

/** A double-click on the title renames it in place. Enter keeps it and Esc does not. */
export const Renaming: Story = {
  render: () => <Renamable />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.dblClick(canvas.getByRole("button", { name: "Empty cart state" }));
    const input = canvas.getByRole("textbox", { name: "Session title" });
    await userEvent.clear(input);
    await userEvent.type(input, "Empty basket{Enter}");
    await expect(canvas.getByRole("button", { name: "Empty basket" })).toBeVisible();
    await userEvent.dblClick(canvas.getByRole("button", { name: "Empty basket" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Session title" }), " again{Escape}");
    await expect(canvas.getByRole("button", { name: "Empty basket" })).toBeVisible();
  },
};

/** A long title truncates last: the people and the room to move the window stay. */
export const LongTitle: Story = {
  render: () => (
    <div style={{ width: 420 }}>
      <TopBar>
        <Title>Show an illustration and a way back to the shop when the cart is empty</Title>
        <TopBarBranch>feat/empty-cart-illustration-and-link</TopBarBranch>
        <TopBarSpacer />
        <AvatarStack people={people} />
        <IconButton icon={Share} label="Share, 3 people here" />
      </TopBar>
    </div>
  ),
};

/** A Settings page: its name and nothing else. */
export const SettingsPage: Story = {
  render: () => (
    <TopBar>
      <TopBarHeading>Settings</TopBarHeading>
      <TopBarSpacer />
    </TopBar>
  ),
};

/** Home: empty, with no hairline. It is there to move the window. */
export const Home: Story = {
  render: () => (
    <TopBar hairline={false} aria-label="Home">
      <TopBarSpacer />
    </TopBar>
  ),
};

/** On Linux the window buttons end the strip of the sheet that touches the right edge. */
export const LinuxWindowButtons: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarSpacer />
      <Button variant="outline" size="sm">
        Changes still wanted
      </Button>
      <TopBarWindowButtons onPress={pressWindowButton} />
    </TopBar>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Maximise" }));
    await expect(pressWindowButton).toHaveBeenCalledWith("maximise");
    await expect(canvas.getByRole("button", { name: "Close window" })).toBeVisible();
  },
};

/** On Linux, where the desktop shows only Close. */
export const LinuxCloseOnly: Story = {
  render: () => (
    <TopBar>
      <Title />
      <TopBarSpacer />
      <TopBarWindowButtons buttons={["close"]} />
    </TopBar>
  ),
};
