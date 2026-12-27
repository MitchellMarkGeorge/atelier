import type { Meta, StoryObj } from "@storybook/react-vite";
import { Row } from "../../storybook/layout.tsx";
import { Kbd, KbdGroup } from "./Kbd.tsx";

const meta = {
  title: "Controls/Kbd",
  component: Kbd,
  tags: ["autodocs"],
  args: { children: "⌘K" },
  parameters: {
    docs: {
      description: {
        component:
          "Shows a keyboard shortcut next to the thing it triggers. Keys are written as on the Mac and read in words on Linux (switch Platform in the toolbar). A hint only: every shortcut also has a visible control.",
      },
    },
  },
} satisfies Meta<typeof Kbd>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Keys: Story = {
  render: () => (
    <Row>
      <Kbd>⌘</Kbd>
      <Kbd>K</Kbd>
      <Kbd>Enter</Kbd>
      <Kbd>Esc</Kbd>
      <Kbd>⇧Tab</Kbd>
      <Kbd>@</Kbd>
      <Kbd>/</Kbd>
    </Row>
  ),
};

/** On Linux the modifier is a word: Ctrl, Alt and Shift. */
export const OnLinux: Story = {
  globals: { platform: "linux" },
  render: () => (
    <Row>
      <Kbd>⌘K</Kbd>
      <Kbd>⌘⇧P</Kbd>
      <Kbd>⇧Tab</Kbd>
    </Row>
  ),
};

/** Keys pressed one after another sit in a group, 4px apart. */
export const Group: Story = {
  render: () => (
    <KbdGroup>
      <Kbd>G</Kbd>
      <Kbd>T</Kbd>
    </KbdGroup>
  ),
};
