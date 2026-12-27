import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Check, Close, RollBack, Search, Send, Settings, Share, Stop } from "../Icon/icons.ts";
import { Row } from "../../storybook/layout.tsx";
import { Button, IconButton } from "./Button.tsx";

const meta = {
  title: "Controls/Button",
  component: Button,
  tags: ["autodocs"],
  args: { children: "Share" },
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "outline", "secondary", "ghost", "destructive", "link"],
    },
    size: { control: "select", options: ["lg", "default", "sm"] },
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

/** The one main action of a view, on `primary`, at weight 600. */
export const Primary: Story = {
  render: () => (
    <Row>
      <Button variant="primary">Create session</Button>
      <Button variant="primary" icon={Check}>
        Approve once
      </Button>
    </Row>
  ),
};

/** The default: an `input` outline on `card`. */
export const Outline: Story = {
  render: () => (
    <Row>
      <Button icon={Share}>Share</Button>
      <Button>Refuse</Button>
    </Row>
  ),
};

export const Secondary: Story = { args: { variant: "secondary", children: "Reply" } };

/** No surface until pointed at: toolbars and rows of actions. */
export const Ghost: Story = {
  render: () => (
    <Row>
      <Button variant="ghost" icon={Check}>
        Resolve
      </Button>
      <IconButton icon={Settings} label="Settings" />
    </Row>
  ),
};

/** Only for rolling back and removing a person. */
export const Destructive: Story = {
  args: { variant: "destructive", icon: RollBack, children: "Roll back" },
};

export const Link: Story = { args: { variant: "link", children: "View on GitHub" } };

/** Large is 32px, for Home and dialogs only. Default is 30px. Small is 26px, inside rows and toolbars. */
export const Sizes: Story = {
  render: () => (
    <Row>
      <Button variant="primary" size="lg">
        Continue
      </Button>
      <Button variant="primary">Continue</Button>
      <Button variant="primary" size="sm">
        Continue
      </Button>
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
      <IconButton variant="primary" size="lg" icon={Send} label="Send" />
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
      <Button>Share</Button>
      <Button variant="ghost">Resolve</Button>
      <Button variant="primary">Create session</Button>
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
  args: { variant: "primary", disabled: true, children: "Mark ready" },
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
  args: { variant: "primary", busy: true, icon: Check, children: "Opening pull request" },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Opening pull request" });
    await expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.tab();
    await expect(button).toHaveFocus();
  },
};

/** The shortcut follows the label, in the platform's own words. */
export const WithShortcut: Story = { args: { children: "New session", keys: "⌘N" } };
