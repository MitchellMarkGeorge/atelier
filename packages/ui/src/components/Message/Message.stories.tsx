import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { CheckpointMarker } from "../CheckpointMarker/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Comments, Copy, Link, OnlyYou } from "../Icon/icons.ts";
import { Markdown } from "../Markdown/index.ts";
import {
  Mention,
  Message,
  MessageActions,
  MessageAvatar,
  MessageBody,
  MessageHeader,
  MessageMeta,
  MessageName,
  MessageProposal,
  MessageTime,
} from "./Message.tsx";

const meta = {
  title: "Thread/Message",
  component: Message,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="wide">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "A message in the thread from a person or an agent. Yours, alone, sits on the right in a bubble on `human-subtle` with no avatar or name; someone else's has the same bubble on the left with their avatar, name and time; an agent's has no bubble, its prose on the page. Each is an `article` labelled by who said it. A system line is a Marker.",
      },
    },
  },
} satisfies Meta<typeof Message>;

export default meta;
type Story = StoryObj<typeof meta>;

const at = (time: string) => new Date(`2026-03-09T${time}:00`);
const args = { label: "" };

/** Yours, working alone: on the right, with its checkpoint beneath. */
export const Yours: Story = {
  args,
  render: () => (
    <Message label="You said" align="end">
      <MessageBody>Add tests for both places.</MessageBody>
      <MessageMeta>
        <CheckpointMarker number={2} time="10:06" before="your prompt" onRollBack={fn()} />
      </MessageMeta>
    </Message>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("article", { name: "You said" })).toBeVisible();
  },
};

function Sending() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <Message label="Earlier, you said" align="end">
        <MessageBody>Build the empty state for the cart page.</MessageBody>
      </Message>
      {sent && (
        <Message label="You said" align="end" justSent>
          <MessageBody>Add tests for both places.</MessageBody>
        </Message>
      )}
      <Button disabled={sent} onClick={() => setSent(true)}>
        Send
      </Button>
    </>
  );
}

/**
 * You have just sent it: it rises out of the message box, so it is clear where the words went.
 * What other people and the agent write simply appears.
 */
export const JustSent: Story = {
  args,
  render: () => <Sending />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    const message = await canvas.findByRole("article", { name: "You said" });
    await waitFor(() => expect(message.getAnimations()).toHaveLength(0));
    await expect(message).toBeVisible();
  },
};

/** Someone else's: on the left with avatar, name and time, and where it came from. */
export const SomeoneElse: Story = {
  args,
  render: () => (
    <Message label="Maya said">
      <MessageAvatar>
        <Avatar name="Maya Lindqvist" presence={2} decorative />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>Maya</MessageName>
        <MessageTime time={at("10:13")} />
        <Badge variant="outline">
          <Icon icon={Comments} />
          From comment 1
        </Badge>
      </MessageHeader>
      <MessageBody>
        <Mention agent>@agent</Mention> make the empty-cart button secondary and change its label to
        “Browse the shop”.
      </MessageBody>
      <MessageMeta>
        <CheckpointMarker number={3} before="Maya's prompt" time="10:13" onRollBack={fn()} />
      </MessageMeta>
    </Message>
  ),
};

/** In a shared session, yours sits on the left like everyone else's. */
export const YoursShared: Story = {
  args,
  render: () => (
    <Message label="You said">
      <MessageAvatar>
        <Avatar name="Sam Okafor" presence={1} decorative />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>You</MessageName>
        <MessageTime time={at("10:14")} />
      </MessageHeader>
      <MessageBody>
        <Mention>@Maya</Mention> does this match the design?
      </MessageBody>
    </Message>
  ),
};

/** An agent's: no bubble, and the header says whose it is. */
export const Agent: Story = {
  args,
  render: () => (
    <Message label="Claude said" from="agent">
      <MessageAvatar>
        <AgentMark name="Claude" />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>Claude · Sam’s agent</MessageName>
        <MessageTime time={at("10:15")} />
      </MessageHeader>
      <MessageBody>
        <Markdown>
          Done. The button now uses the secondary style and reads “Browse the shop”. I left the
          heading as it was, since `SHOP-482` specifies that wording.
        </Markdown>
      </MessageBody>
    </Message>
  ),
};

/** Streaming: a caret after the last character, and the article says it is busy. */
export const Streaming: Story = {
  args,
  render: () => (
    <Message label="Claude said" from="agent" streaming>
      <MessageAvatar>
        <AgentMark name="Claude" />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>Claude</MessageName>
        <MessageTime time={at("10:15")}>now</MessageTime>
      </MessageHeader>
      <MessageBody>
        <Markdown streaming>Done. The button now uses the secondary style and reads</Markdown>
      </MessageBody>
    </Message>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("article")).toHaveAttribute("aria-busy", "true");
  },
};

const suggestion = (footer: React.ReactNode) => (
  <Message label="Maya said">
    <MessageAvatar>
      <Avatar name="Maya Lindqvist" presence={2} decorative />
    </MessageAvatar>
    <MessageHeader>
      <MessageName>Maya</MessageName>
      <MessageTime time={at("10:52")} />
    </MessageHeader>
    <MessageBody>Sam, could the agent do this?</MessageBody>
    <MessageProposal>
      Make the empty-cart button secondary and change its label to “Browse the shop”.
      {footer}
    </MessageProposal>
  </Message>
);

/** A suggestion, as the owner sees it: Send to Claude, or Dismiss. */
export const SuggestionForOwner: Story = {
  args,
  render: () =>
    suggestion(
      <div style={{ display: "flex", gap: "var(--space-2)" }}>
        <Button size="sm">Send to Claude</Button>
        <Button size="sm" variant="ghost">
          Dismiss
        </Button>
      </div>,
    ),
};

/** The same suggestion, as everyone else sees it. */
export const SuggestionWaiting: Story = {
  args,
  render: () => suggestion(<MessageMeta>Waiting for Sam</MessageMeta>),
};

/** Once used: a tick, and who sent it. */
export const SuggestionSent: Story = {
  args,
  render: () =>
    suggestion(
      <MessageMeta>
        <Icon icon={Check} size={14} />
        Sam sent it to Claude · 10:56
      </MessageMeta>,
    ),
};

/** Only you: an answer the asker kept private, with a way to share it. */
export const OnlyYouVariant: Story = {
  name: "Only You",
  args,
  render: () => (
    <Message label="Claude said, only to you" from="agent">
      <MessageAvatar>
        <AgentMark name="Claude" />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>My design agent</MessageName>
        <Badge variant="outline">
          <Icon icon={OnlyYou} />
          Only you
        </Badge>
      </MessageHeader>
      <MessageBody>
        <Markdown>The spacing in the design is 24px above the heading, not 16px.</Markdown>
      </MessageBody>
      <div>
        <Button size="sm" variant="outline">
          Share with everyone
        </Button>
      </div>
    </Message>
  ),
};

/** Inviting: the line beneath says the person has not joined yet. */
export const Inviting: Story = {
  args,
  render: () => (
    <Message label="You said" align="end">
      <MessageBody>
        <Mention>@Noor</Mention> can you check the copy?
      </MessageBody>
      <MessageMeta>Noor was invited and has not joined yet</MessageMeta>
    </Message>
  ),
};

/** Focus reveals the actions: copy, comment on this, link to this moment. */
export const Actions: Story = {
  args,
  render: () => (
    <Message label="Maya said">
      <MessageAvatar>
        <Avatar name="Maya Lindqvist" presence={2} decorative />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>Maya</MessageName>
        <MessageTime time={at("10:13")} />
      </MessageHeader>
      <MessageBody>Close. The button should be the secondary style.</MessageBody>
      <MessageActions>
        <IconButton icon={Copy} label="Copy" size="sm" />
        <IconButton icon={Comments} label="Comment on this" size="sm" />
        <IconButton icon={Link} label="Link to this moment" size="sm" />
      </MessageActions>
    </Message>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button", { name: "Copy" })).toHaveFocus();
  },
};
