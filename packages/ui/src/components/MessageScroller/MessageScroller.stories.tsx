import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Icon } from "../Icon/index.ts";
import { Latest } from "../Icon/icons.ts";
import { Markdown } from "../Markdown/index.ts";
import { Marker, MarkerContent, MarkerIcon } from "../Marker/index.ts";
import { Skeleton } from "../Skeleton/index.ts";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "./MessageScroller.tsx";
import styles from "./MessageScroller.stories.module.css";

const meta = {
  title: "Conversation/MessageScroller",
  component: MessageScroller,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'The scrolling thread: it keeps the newest content in view while you are at the bottom and leaves you alone when you are not. A column no wider than `size-thread-max`, centred, with a "jump to latest" pill at the bottom centre when scrolled up. It follows new content only within 80px of the bottom; older events load above without moving what is on screen. It is a log, so additions are announced politely. End jumps to latest and Home to the start.',
      },
    },
  },
} satisfies Meta<typeof MessageScroller>;

export default meta;
type Story = StoryObj<typeof meta>;

const events = Array.from({ length: 14 }, (_, index) => ({
  id: `event-${index + 1}`,
  text:
    index % 2 === 0
      ? `Step ${index + 1}: I moved the empty state into its own component so the cart page and the mini-cart share it.`
      : `Reply ${index + 1}: close. The button should be the secondary style.`,
}));

function Thread({
  position,
  anchor,
  top,
  pill,
}: {
  position?: "end" | "start" | "last-anchor";
  anchor?: string;
  top?: ReactNode;
  pill?: ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <MessageScrollerProvider {...(position ? { defaultScrollPosition: position } : {})}>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              {top}
              {events.map((event) => (
                <MessageScrollerItem
                  key={event.id}
                  messageId={event.id}
                  scrollAnchor={event.id === anchor}
                >
                  {event.id === anchor && (
                    <Marker tone="strong" className={styles.unread}>
                      <MarkerIcon>
                        <Icon icon={Latest} />
                      </MarkerIcon>
                      <MarkerContent>New since you left</MarkerContent>
                    </Marker>
                  )}
                  <Markdown>{event.text}</Markdown>
                </MessageScrollerItem>
              ))}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton>{pill}</MessageScrollerButton>
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  );
}

/** At the bottom and following: no pill. */
export const AtBottom: Story = {
  render: () => <Thread position="end" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("log")).toBeInTheDocument();
    await waitFor(() => expect(canvas.getByText(/^Reply 14/)).toBeVisible());
    await expect(
      canvasElement.querySelector('[data-slot="message-scroller-button"]'),
    ).toHaveAttribute("data-active", "false");
  },
};

/** Scrolled up while the agent works: the pill says how much is new and what is happening. */
export const ScrolledUp: Story = {
  render: () => <Thread position="start" pill="2 new · agent is working" />,
  play: async ({ canvasElement }) => {
    const pill = await within(canvasElement).findByRole("button", {
      name: "2 new · agent is working",
    });
    await waitFor(() => expect(pill).toHaveAttribute("data-active", "true"));
  },
};

/** The pill jumps to the latest and then goes away. */
export const JumpToLatest: Story = {
  render: () => <Thread position="start" pill="2 new · agent is working" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pill = await canvas.findByRole("button", { name: "2 new · agent is working" });
    await waitFor(() => expect(pill).toHaveAttribute("data-active", "true"));
    await userEvent.click(pill);
    await waitFor(() => expect(pill).toHaveAttribute("data-active", "false"), { timeout: 4000 });
    await expect(canvas.getByText(/^Reply 14/)).toBeVisible();
  },
};

/** Opening a session lands on the first unread event, under its marker. */
export const FirstUnread: Story = {
  render: () => <Thread position="last-anchor" anchor="event-9" />,
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).getByText("New since you left")).toBeVisible(),
    );
  },
};

/** Loading older events: a skeleton at the top, in the shape of what is coming. */
export const LoadingOlder: Story = {
  render: () => (
    <Thread
      position="start"
      top={
        <div className={styles.older} aria-busy>
          <Skeleton className={styles.line} />
          <Skeleton className={styles.shortLine} />
        </div>
      }
    />
  ),
};

/** The thread takes focus, so the keyboard can scroll it. */
export const Focus: Story = {
  render: () => <Thread position="end" />,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("region", { name: "Thread" })).toHaveFocus();
  },
};
