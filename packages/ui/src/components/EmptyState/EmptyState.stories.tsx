import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { EmptyState } from "./EmptyState.tsx";
import { ILLUSTRATIONS, type EmptyIllustration } from "./illustrations.tsx";

const meta = {
  title: "Status/EmptyState",
  component: EmptyState,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What a place shows when there is nothing in it yet: a drawing of what is missing, one line, one sentence, and usually one button. New says what will fill it. One thing to do has the button that does it. Handled says so plainly, with no button. Hidden by a filter names the filter and offers to take it away.",
      },
    },
  },
  args: {
    illustration: "changes",
    title: "Nothing changed yet",
    children:
      "Each file the agent edits shows here as it happens. Your own checkout is not touched.",
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** New: what will fill it. */
export const New: Story = {};

const ask = fn();
/** One thing to do: the button that does it. */
export const OneThingToDo: Story = {
  args: {
    illustration: "tests",
    title: "No tests have run yet",
    children: "When the agent runs your tests, each run is kept here with its result.",
    actions: (
      <Button variant="outline" size="sm" onClick={ask}>
        Ask Claude to run them
      </Button>
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    await expect(ask).toHaveBeenCalled();
  },
};

/** Handled: said plainly, with no button. */
export const Handled: Story = {
  args: {
    illustration: "inbox",
    title: "Nothing needs you",
    children: "Approvals, questions, mentions and finished sessions show up here.",
  },
};

/** Hidden by a filter: it names the filter, and offers to take it away. */
export const HiddenByAFilter: Story = {
  args: {
    illustration: "inbox",
    mark: false,
    title: "Nobody has mentioned you",
    children: "You are looking at mentions only.",
    actions: (
      <Button variant="outline" size="sm">
        Show everything
      </Button>
    ),
  },
};

/** In a small panel, the line is smaller. */
export const InASmallPanel: Story = {
  args: {
    illustration: "people",
    size: "panel",
    title: "Only you are here",
    children: "People you invite can read, write and suggest.",
    actions: (
      <Button variant="outline" size="sm">
        Invite someone
      </Button>
    ),
  },
};

const isDrawing = (name: string): name is EmptyIllustration => name in ILLUSTRATIONS;

/** Every drawing. Solid is what exists, and dashed is what will come. */
export const Drawings: Story = {
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
      {Object.keys(ILLUSTRATIONS)
        .filter(isDrawing)
        .map((name) => (
          <EmptyState key={name} illustration={name} size="panel" title={name} />
        ))}
    </div>
  ),
};
