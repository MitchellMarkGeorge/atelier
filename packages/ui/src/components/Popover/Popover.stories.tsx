import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { TrustEdit } from "../Icon/icons.ts";
import { Stage } from "../../storybook/layout.tsx";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "./Popover.tsx";
import styles from "./Popover.stories.module.css";

const meta = {
  title: "Overlays/Popover",
  component: Popover,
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
          "A small floating panel anchored to its trigger, for detail that would crowd the page. A Popover opens on a press and may hold controls; Esc or a press outside closes it and focus returns. A Hover Card opens when its trigger is pointed at or focused and only shows; what it shows must also be reachable another way. Both sit below the trigger, flip to stay on screen, and have no arrow.",
      },
    },
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

function Usage({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <Popover {...(defaultOpen ? { defaultOpen } : {})}>
      <PopoverTrigger render={<Button variant="outline" />}>Usage</PopoverTrigger>
      <PopoverContent>
        <PopoverHeader>
          <PopoverTitle>Usage this session</PopoverTitle>
          <PopoverDescription>Sam’s Claude account</PopoverDescription>
        </PopoverHeader>
        <dl className={styles.usage}>
          <dt>Sam</dt>
          <dd>121k tokens</dd>
          <dt>Maya</dt>
          <dd>48k tokens</dd>
          <dt>Noor</dt>
          <dd>15k tokens</dd>
        </dl>
        <Button variant="outline" size="sm">
          See the breakdown
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/** It may hold controls. */
export const Open: Story = {
  render: () => <Usage defaultOpen />,
  play: async () => {
    await within(document.body).findByRole("dialog", { name: "Usage this session" });
  },
};

/** A press opens it; Esc closes it and focus returns to the trigger. */
export const OpensAndCloses: Story = {
  render: () => <Usage />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Usage" });
    await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    await userEvent.click(trigger);
    await within(document.body).findByRole("dialog", { name: "Usage this session" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** A hover card on a person: read-only, and the same details are on their profile. */
export const HoverCardOnAPerson: Story = {
  render: () => (
    <HoverCard defaultOpen>
      <HoverCardTrigger href="#maya" className={styles.link}>
        Maya Lindqvist
      </HoverCardTrigger>
      <HoverCardContent>
        <PopoverHeader>
          <span className={styles.name}>Maya Lindqvist</span>
          <span className={styles.caption}>Design · Team Storefront</span>
        </PopoverHeader>
        <div className={styles.row}>
          <Badge variant="edit">
            <Icon icon={TrustEdit} />
            Edit
          </Badge>
          <span className={styles.caption}>In this session · 4m</span>
        </div>
      </HoverCardContent>
    </HoverCard>
  ),
  play: async () => {
    await waitFor(() =>
      expect(within(document.body).getByText("Design · Team Storefront")).toBeVisible(),
    );
  },
};
