import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Archive, Check } from "../Icon/icons.ts";
import { Stage } from "../../storybook/layout.tsx";
import { Toaster, toast } from "./Toast.tsx";

const meta = {
  title: "Overlays/Toast",
  component: Toaster,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Stage>
        <Story />
        <Toaster />
      </Stage>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'A brief confirmation that something the person just did has worked: "Copied", "Invite sent", "Archived". One line, with an optional icon or avatar before it and one optional action. Bottom right, up to three at a time. It leaves after 4 seconds, or 8 with an action, waits while pointed at or focused, and never takes focus. Never for errors, states or anything the person must act on, and never the only copy of a piece of information.',
      },
    },
  },
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One line, with an icon. Focus stays where it was. */
export const Confirmation: Story = {
  render: () => (
    <Button
      variant="outline"
      onClick={() => toast("Branch name copied", { leading: <Icon icon={Check} /> })}
    >
      Copy branch name
    </Button>
  ),
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Copy branch name" });
    await userEvent.click(button);
    const words = await within(document.body).findByText("Branch name copied");
    await waitFor(() => expect(words).toBeVisible());
    await expect(button).toHaveFocus();
  },
};

/** One action, and twice as long to reach it. */
export const WithUndo: Story = {
  render: () => (
    <Button
      variant="outline"
      onClick={() =>
        toast("Archived “Spike: image CDN”", {
          leading: <Icon icon={Archive} />,
          action: { label: "Undo", onClick: () => {} },
        })
      }
    >
      Archive
    </Button>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Archive" }));
    const undo = await within(document.body).findByRole("button", { name: "Undo" });
    await waitFor(() => expect(undo).toBeVisible());
  },
};

/** Without an icon. */
export const WordsOnly: Story = {
  render: () => (
    <Button variant="outline" onClick={() => toast("Invite sent to Maya")}>
      Invite Maya
    </Button>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Invite Maya" }));
    await within(document.body).findByText("Invite sent to Maya");
  },
};

/** Several stack upwards from the corner, the newest at the bottom. */
export const Stacked: Story = {
  render: () => (
    <Button
      variant="outline"
      onClick={() => {
        toast("Invite sent to Maya");
        toast("Invite sent to Noor");
        toast("Link copied", { leading: <Icon icon={Check} /> });
      }}
    >
      Invite two people and copy the link
    </Button>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    await within(document.body).findByText("Link copied");
  },
};
