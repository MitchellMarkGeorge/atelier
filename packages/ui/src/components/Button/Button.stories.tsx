import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Icon } from "../Icon/index.ts";
import { Check, Close, RollBack, Search, Send, Settings, Share, Stop } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Row } from "../../storybook/layout.tsx";
import { Button, IconButton } from "./Button.tsx";

const meta = {
  title: "Controls/Button",
  component: Button,
  tags: ["autodocs"],
  args: { variant: "outline", children: "Share" },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "outline", "secondary", "ghost", "destructive", "link"],
    },
    size: { control: "select", options: ["lg", "default", "sm", "icon-lg", "icon", "icon-sm"] },
    busy: { control: "boolean" },
    disabled: { control: "boolean" },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Every action in the app. One primary button per view; everything else is outline or ghost. Destructive is kept for rolling back and removing a person: refusing is outline, because refusing is the safe choice. Icon-only buttons are `IconButton`s, which always have a name and a tooltip.",
      },
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** `default`: the primary button, the one main action of a view, on `primary` at weight 600. */
export const Primary: Story = {
  render: () => (
    <Row>
      <Button>Create session</Button>
      <Button>
        <Icon icon={Check} />
        Approve once
      </Button>
    </Row>
  ),
};

/** An `input` outline on `card`: most buttons. */
export const Outline: Story = {
  render: () => (
    <Row>
      <Button variant="outline">
        <Icon icon={Share} />
        Share
      </Button>
      <Button variant="outline">Refuse</Button>
    </Row>
  ),
};

export const Secondary: Story = { args: { variant: "secondary", children: "Reply" } };

/** No surface until pointed at: toolbars and rows of actions. */
export const Ghost: Story = {
  render: () => (
    <Row>
      <Button variant="ghost">
        <Icon icon={Check} />
        Resolve
      </Button>
      <IconButton icon={Settings} label="Settings" />
    </Row>
  ),
};

/** Only for rolling back and removing a person. */
export const Destructive: Story = {
  render: () => (
    <Button variant="destructive">
      <Icon icon={RollBack} />
      Roll back
    </Button>
  ),
};

export const Link: Story = { args: { variant: "link", children: "View on GitHub" } };

/** Large is 32px, for Home and dialogs only. Default is 30px. Small is 26px, inside rows and toolbars. */
export const Sizes: Story = {
  render: () => (
    <Row>
      <Button size="lg">Continue</Button>
      <Button>Continue</Button>
      <Button size="sm">Continue</Button>
    </Row>
  ),
};

/** Squares of 30px and 26px. Each has a name, which its tooltip shows. */
export const IconButtons: Story = {
  render: () => (
    <Row>
      <IconButton variant="outline" icon={Search} label="Search" keys="⌘K" />
      <IconButton variant="outline" size="sm" icon={Close} label="Close" />
      <IconButton icon={Settings} label="Settings" />
    </Row>
  ),
};

/** Send and Stop are 32px squares with `radius-md`. While the agent works, Send becomes Stop. */
export const SendAndStop: Story = {
  render: () => (
    <Row>
      <IconButton variant="default" size="lg" icon={Send} label="Send" />
      <IconButton variant="secondary" size="lg" icon={Stop} label="Stop" />
    </Row>
  ),
};

/**
 * Point at one: outline and ghost take a `muted` fill, and filled buttons darken a step.
 * Pressed, the fill steps once more.
 */
export const HoverAndPressed: Story = {
  render: () => (
    <Row>
      <Button variant="outline">Share</Button>
      <Button variant="ghost">Resolve</Button>
      <Button>Create session</Button>
    </Row>
  ),
};

/** A 2px `ring` outline, 2px away, from the keyboard. */
export const Focus: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button", { name: "Share" })).toHaveFocus();
  },
};

/** At 50%, and out of the tab order. */
export const Disabled: Story = {
  args: { variant: "default", disabled: true, children: "Mark ready" },
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button")).not.toHaveFocus();
  },
};

/**
 * A spinner takes the icon's place and the label says what is happening. It cannot be pressed,
 * but stays in the tab order so its label is announced.
 */
export const Busy: Story = {
  args: { variant: "default", busy: true },
  render: (args) => (
    <Button {...args}>
      <Icon icon={Check} />
      Opening pull request
    </Button>
  ),
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Opening pull request" });
    await expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.tab();
    await expect(button).toHaveFocus();
  },
};

/** The shortcut follows the label, in the platform's own words. */
export const WithShortcut: Story = {
  render: () => (
    <Button variant="outline">
      New session <Kbd>⌘N</Kbd>
    </Button>
  ),
};
