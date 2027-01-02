import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Tests } from "../Icon/icons.ts";
import { PromptComposer, PromptComposerPill } from "../PromptComposer/index.ts";
import {
  CommentList,
  CommentOutcome,
  type CommentListProps,
  type ListedComment,
} from "./CommentList.tsx";

const jonas = { name: "Jonas Weber", presence: 4 } as const;
const maya = { name: "Maya Lindqvist", presence: 2 } as const;
const comments: ListedComment[] = [
  {
    id: "key",
    author: jonas,
    time: "10:38",
    place: "retry.ts 7–8",
    body: "This makes a new key on every attempt. Make the key once, outside the loop.",
    suggestedEdit: true,
    status: "open",
  },
  {
    id: "delay",
    author: jonas,
    time: "10:38",
    place: "retry.ts 4",
    body: "Add some randomness to the delays, or every order that failed together retries together.",
    status: "open",
  },
  {
    id: "test",
    author: jonas,
    time: "10:38",
    place: "Test run",
    icon: Tests,
    body: "There is no test for a charge that went through but lost its answer.",
    status: "open",
  },
  {
    id: "words",
    author: maya,
    time: "10:36",
    place: "PayButton.tsx 52",
    body: "“Still trying your card” could read as trying a different card. Is “Still trying” enough?",
    status: "open",
  },
  {
    id: "name",
    author: maya,
    time: "10:20",
    place: "charge.ts 22",
    body: "This helper has no callers left.",
    status: "resolved",
  },
];

function Choosing(props: CommentListProps) {
  const [chosen, setChosen] = useState<readonly string[]>(props.chosen ?? []);
  return (
    <CommentList
      {...props}
      chosen={chosen}
      onChosenChange={(next) => {
        setChosen(next);
        props.onChosenChange?.(next);
      }}
    />
  );
}

const meta = {
  title: "Review/CommentList",
  component: CommentList,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 520 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The Comments tab. Comments are open, fixed or resolved: the agent fixes, and whoever wrote a comment says when it is resolved. The owner ticks several and they go to the agent as one prompt, from the message box, where each is a pill that can be taken off.",
      },
    },
  },
  args: { comments, chosen: [], onChosenChange: fn(), onOpen: fn(), onOutcome: fn() },
  render: (args) => <Choosing {...args} />,
} satisfies Meta<typeof CommentList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The owner ticks the ones to send. */
export const ForTheOwner: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const first = canvas.getByRole("checkbox", { name: /Jonas Weber’s comment on retry.ts 7–8/ });
    await expect(first).toHaveAccessibleDescription(/Make the key once/);
    await userEvent.click(first);
    await userEvent.click(canvas.getByRole("checkbox", { name: /Test run/ }));
    await expect(args.onChosenChange).toHaveBeenLastCalledWith(["key", "test"]);
    await userEvent.click(canvas.getByRole("button", { name: "Go to retry.ts 4" }));
    await expect(args.onOpen).toHaveBeenCalledWith("delay");
    await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
    await expect(args.onChosenChange).toHaveBeenLastCalledWith([]);
  },
};

/** Everyone else reads them. Only the owner sends to the agent. */
export const ForEveryoneElse: Story = {
  render: () => <CommentList comments={comments} onOpen={fn()} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("checkbox")).toBeNull();
  },
};

const place = (id: string) => comments.find((item) => item.id === id)?.place ?? id;
function WithTheMessageBox() {
  const [chosen, setChosen] = useState<readonly string[]>(["key", "delay", "test"]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <CommentList comments={comments} chosen={chosen} onChosenChange={setChosen} />
      <PromptComposer
        placeholder="Tell Claude what to do"
        agentState="idle"
        defaultValue="Use Jonas’s edit for the first one."
        above={
          chosen.length === 0
            ? undefined
            : chosen.map((id) => (
                <PromptComposerPill
                  key={id}
                  removeLabel={`Remove ${place(id)}`}
                  onRemove={() => setChosen(chosen.filter((item) => item !== id))}
                >
                  {place(id)}
                </PromptComposerPill>
              ))
        }
        note={
          chosen.length > 0 &&
          `${chosen.length} ${chosen.length === 1 ? "comment" : "comments"}, one prompt`
        }
      />
    </div>
  );
}

/** With the message box: what is ticked is a pill there, and all of it is one prompt. */
export const OnePrompt: Story = {
  render: () => <WithTheMessageBox />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("3 comments, one prompt")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Remove retry.ts 4" }));
    await expect(canvas.getByText("2 comments, one prompt")).toBeVisible();
    await expect(canvas.getByRole("checkbox", { name: /retry.ts 4/ })).not.toBeChecked();
  },
};

/** What was sent and is on its way. It cannot be ticked, or it would be sent twice. */
export const OnTheirWay: Story = {
  args: {
    comments: [
      { ...comments[0]!, outcome: { kind: "fixing", by: "Sam" } },
      { ...comments[1]!, outcome: { kind: "queued", place: "Second in the queue" } },
      { ...comments[2]!, outcome: { kind: "stopped" } },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("checkbox", { name: /retry.ts 7–8/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Send again" }));
    await expect(args.onOutcome).toHaveBeenCalledWith("test", "send-again");
  },
};

/** Fixed, and waiting for whoever wrote them to say so. */
export const FixedOnes: Story = {
  args: {
    defaultShown: "fixed",
    comments: [
      {
        ...comments[0]!,
        status: "fixed",
        outcome: { kind: "fixed", prompt: "#5", added: 3, removed: 2 },
      },
      { ...comments[1]!, status: "fixed", outcome: { kind: "fixed", prompt: "#5", added: 4 } },
    ],
  },
};

/** None in this list. */
export const NothingOpen: Story = {
  args: { comments: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nothing is open")).toBeVisible();
    await userEvent.click(canvas.getByRole("radio", { name: /Resolved/ }));
    await expect(canvas.getByText("Nothing resolved yet")).toBeVisible();
  },
};

/** When the code under a comment has moved on, and for someone who is not the owner. */
export const OtherOutcomes: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <CommentOutcome outcome={{ kind: "outdated", prompt: "#7" }} />
      <CommentOutcome outcome={{ kind: "file-gone", file: "retry-old.ts" }} />
      <CommentOutcome outcome={{ kind: "rolled-back", prompt: "#5" }} />
      <CommentOutcome outcome={{ kind: "owner-only", owner: "Sam" }} />
    </div>
  ),
};
