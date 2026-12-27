import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Archive, Branch, Copy, Delete, Pin, Rename, Repository, Share } from "../Icon/icons.ts";
import { Stage } from "../../storybook/layout.tsx";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./DropdownMenu.tsx";

const meta = {
  title: "Overlays/DropdownMenu",
  component: DropdownMenu,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Stage>
        <Story />
      </Stage>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "A list of actions on one object, opened from a button: the session menu, message actions, the account menu. Items are 30px with an optional icon, a label and a shortcut at the right; groups are divided by a hairline and may have a small label. A destructive item is always last, behind a separator. A disabled item stays reachable by keyboard so its reason can be read. Arrow keys move, typing jumps, Enter runs an item, Esc closes the menu and returns focus, and Arrow Right opens a submenu.",
      },
    },
  },
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

function SessionMenu({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <DropdownMenu {...(defaultOpen ? { defaultOpen } : {})}>
      <DropdownMenuTrigger render={<Button variant="ghost" />}>
        Empty cart state
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Session">
        <DropdownMenuItem>
          <Icon icon={Pin} />
          Pin
          <DropdownMenuShortcut>P</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Icon icon={Rename} />
          Rename
          <DropdownMenuShortcut>R</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Icon icon={Share} />
          Share
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Icon icon={Branch} />
          Copy branch name
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Icon icon={Repository} />
            Open folder in
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Your editor</DropdownMenuItem>
            <DropdownMenuItem>Terminal</DropdownMenuItem>
            <DropdownMenuItem>Finder</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Icon icon={Archive} />
          Archive
          <DropdownMenuShortcut>A</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive">
          <Icon icon={Delete} />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The session menu: icons, single-letter shortcuts, a submenu, and Delete last. */
export const Open: Story = {
  render: () => <SessionMenu defaultOpen />,
  play: async () => {
    await within(document.body).findByRole("menu");
  },
};

/** Arrow keys move the highlight, which is a `muted` fill. Esc closes and returns focus. */
export const Keyboard: Story = {
  render: () => <SessionMenu />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Empty cart state" });
    await userEvent.click(trigger);
    const menu = await within(document.body).findByRole("menu");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await waitFor(() =>
      expect(within(menu).getByRole("menuitem", { name: /Rename/ })).toHaveAttribute(
        "data-highlighted",
      ),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** A disabled item is at 50%, with the reason at its right. */
export const DisabledItem: Story = {
  render: () => (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger render={<Button variant="ghost" />}>Message</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>
          <Icon icon={Copy} />
          Copy text
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <Icon icon={Rename} />
          Edit
          <DropdownMenuShortcut>Only Sam can</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

function WorklogMenu() {
  const [thoughts, setThoughts] = useState(true);
  const [output, setOutput] = useState(false);
  const [detail, setDetail] = useState("steps");
  return (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger render={<Button variant="outline" />}>Show</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>In the worklog</DropdownMenuLabel>
          <DropdownMenuCheckboxItem checked={thoughts} onCheckedChange={setThoughts}>
            Thoughts
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={output} onCheckedChange={setOutput}>
            Tool output
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Detail</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={detail} onValueChange={setDetail}>
            <DropdownMenuRadioItem value="summary">Summary</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="steps">Steps</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="full">Full</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Groups with labels. A checked item has a check at its right. */
export const CheckableItems: Story = {
  render: () => <WorklogMenu />,
  play: async () => {
    const menu = await within(document.body).findByRole("menu");
    await expect(within(menu).getByRole("menuitemcheckbox", { name: "Thoughts" })).toBeChecked();
    await expect(within(menu).getByRole("menuitemradio", { name: "Steps" })).toBeChecked();
  },
};

/** On Linux a shortcut reads in words. */
export const ShortcutsOnLinux: Story = {
  globals: { platform: "linux" },
  render: () => (
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger render={<Button variant="ghost" />}>Sam Okafor</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>
          Settings
          <DropdownMenuShortcut>⌘,</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem>
          Shortcuts
          <DropdownMenuShortcut>⌘/</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};
