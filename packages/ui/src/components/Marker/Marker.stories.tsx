import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Icon } from "../Icon/index.ts";
import { Day, Joined, Latest, Paused, Stop } from "../Icon/icons.ts";
import { Marker, MarkerContent, MarkerIcon } from "./Marker.tsx";

const meta = {
  title: "Conversation/Marker",
  component: Marker,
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
          'A line in the thread that nobody said: a centred caption with an icon, for joins, pauses, day breaks and "New since you left". It is a note, so a screen reader does not take it for a message.',
      },
    },
  },
} satisfies Meta<typeof Marker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Someone joined. */
export const Join: Story = {
  render: () => (
    <Marker>
      <MarkerIcon>
        <Icon icon={Joined} />
      </MarkerIcon>
      <MarkerContent>Maya joined from Slack · caught up at 10:11</MarkerContent>
    </Marker>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("note")).toHaveTextContent("Maya joined");
  },
};

/** A day break. */
export const DayBreak: Story = {
  render: () => (
    <Marker>
      <MarkerIcon>
        <Icon icon={Day} />
      </MarkerIcon>
      <MarkerContent>Yesterday</MarkerContent>
    </Marker>
  ),
};

/** A person paused the agent. */
export const Pause: Story = {
  render: () => (
    <Marker>
      <MarkerIcon>
        <Icon icon={Paused} />
      </MarkerIcon>
      <MarkerContent>Sam paused the agent · 10:31</MarkerContent>
    </Marker>
  ),
};

/** A person stopped a reply part-way: this follows the interrupted message. */
export const Stopped: Story = {
  render: () => (
    <Marker>
      <MarkerIcon>
        <Icon icon={Stop} />
      </MarkerIcon>
      <MarkerContent>Stopped by Sam</MarkerContent>
    </Marker>
  ),
};

/** The one a returning reader looks for, in `foreground`. */
export const NewSinceYouLeft: Story = {
  render: () => (
    <Marker tone="strong">
      <MarkerIcon>
        <Icon icon={Latest} />
      </MarkerIcon>
      <MarkerContent>New since you left</MarkerContent>
    </Marker>
  ),
};

/** With a rule either side. */
export const Separator: Story = {
  render: () => (
    <Marker variant="separator">
      <MarkerContent>Yesterday</MarkerContent>
    </Marker>
  ),
};

/** With a rule beneath. */
export const Border: Story = {
  render: () => (
    <Marker variant="border">
      <MarkerContent>Earlier in this session</MarkerContent>
    </Marker>
  ),
};
