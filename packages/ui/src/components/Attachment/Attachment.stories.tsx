import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Icon } from "../Icon/index.ts";
import { Busy, Close, DesignFrame, File, Picture, type IconComponent } from "../Icon/icons.ts";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
  type AttachmentState,
} from "./Attachment.tsx";

const meta = {
  title: "Conversation/Attachment",
  component: Attachment,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A file, image or design frame added to a prompt or comment. A tile with a 28px thumbnail or type icon, the name (medium, truncated in the middle), size or kind, and a remove button while composing. Each tile is a group named by file and state, and remove buttons are named with the file.",
      },
    },
  },
} satisfies Meta<typeof Attachment>;

export default meta;
type Story = StoryObj<typeof meta>;

interface TileProps {
  name: string;
  detail: string;
  icon: IconComponent;
  state?: AttachmentState;
  onRemove?: () => void;
  onOpen?: () => void;
}

function Tile({ name, detail, icon, state = "done", onRemove, onOpen }: TileProps) {
  return (
    <Attachment label={`${name}, ${detail}`} state={state}>
      {onOpen && <AttachmentTrigger aria-label={`Open ${name}`} onClick={onOpen} />}
      <AttachmentMedia>
        <Icon icon={state === "uploading" ? Busy : icon} />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{name}</AttachmentTitle>
        <AttachmentDescription>{detail}</AttachmentDescription>
      </AttachmentContent>
      {onRemove && (
        <AttachmentActions>
          <AttachmentAction icon={Close} label={`Remove ${name}`} onClick={onRemove} />
        </AttachmentActions>
      )}
    </Attachment>
  );
}

const args = { label: "" };

/** Ready, in the composer: an image, a design frame and a file. */
export const Ready: Story = {
  args,
  render: () => (
    <AttachmentGroup>
      <Tile name="cart-empty.png" detail="184 KB" icon={Picture} onRemove={fn()} />
      <Tile name="Cart / Empty" detail="Figma frame" icon={DesignFrame} onRemove={fn()} />
      <Tile name="brief.md" detail="2 KB" icon={File} onRemove={fn()} />
    </AttachmentGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("group", { name: "cart-empty.png, 184 KB" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Remove brief.md" })).toBeVisible();
  },
};

/** Uploading: a spinner and the percentage. */
export const Uploading: Story = {
  args,
  render: () => (
    <Tile name="screens.zip" detail="Uploading 40%" icon={File} state="uploading" onRemove={fn()} />
  ),
};

/** Failed: a `destructive` ring and the reason in words. */
export const Failed: Story = {
  args,
  render: () => (
    <Tile
      name="recording.mov"
      detail="Too large · 25 MB limit"
      icon={File}
      state="error"
      onRemove={fn()}
    />
  ),
};

/** Sent: no remove button, and a click opens it. */
export const Sent: Story = {
  args,
  render: () => <Tile name="cart-empty.png" detail="184 KB" icon={Picture} onOpen={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Open cart-empty.png" })).toHaveFocus();
  },
};

/** A long name is cut in the middle, so its start and its extension both show. */
export const LongName: Story = {
  args,
  render: () => (
    <Tile
      name="checkout-flow-empty-state-final-v3.png"
      detail="1.2 MB"
      icon={Picture}
      onRemove={fn()}
    />
  ),
};

/** Tab reaches the remove button, which is named with the file. */
export const Remove: Story = {
  args,
  render: () => <Tile name="brief.md" detail="2 KB" icon={File} onRemove={fn()} />,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole("button", { name: "Remove brief.md" }),
    ).toHaveFocus();
  },
};
