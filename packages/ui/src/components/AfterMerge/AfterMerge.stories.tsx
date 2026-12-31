import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Fold } from "../Collapsible/index.ts";
import { PromptComposer } from "../PromptComposer/index.ts";
import { PullRequestCard } from "../PullRequestCard/index.ts";
import { Follows, LeftOver, NotInMerge, TidiedUp, WasItMerged, WhatStays } from "./AfterMerge.tsx";
import { MergeNotice, type MergeNoticeKind } from "./MergeNotice.tsx";

const meta = {
  title: "Review/AfterMerge",
  component: TidiedUp,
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
          "What a session is once its pull request is merged. It tidies up by itself: the session’s copy of the project, anything still running and its checkpoints go, and the conversation stays. The card in the Summary says what went and what did not. Work that the merge does not have is never cleared away: the session asks about it first.",
      },
    },
  },
  args: {
    freed: "1.2 GB",
    stopped: ["pnpm dev"],
    checkpoints: 3,
    into: "main",
    branch: "atelier/retry-failed-payments-8f2k",
    leaves: "tomorrow",
    onDeleteBranch: fn(),
  },
} satisfies Meta<typeof TidiedUp>;

export default meta;
type Story = StoryObj<typeof meta>;

const merged = (
  <PullRequestCard
    pullRequest={{
      id: "482",
      number: "#482",
      title: "Retry failed card payments",
      state: "merged",
      href: "https://github.com",
      from: "atelier/retry-failed-payments-8f2k",
      into: "main",
    }}
    merge={{ by: { name: "You" }, at: "11:20", commit: "b81f6c3", from: 3 }}
  />
);

/** Merged and tidied up, under its pull request. */
export const Tidied: Story = {
  render: (args) => (
    <>
      {merged}
      <TidiedUp {...args} />
    </>
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("group", { name: "Tidied up" })).toHaveTextContent(
      "1.2 GB freed",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Delete branch" }));
    await expect(args.onDeleteBranch).toHaveBeenCalled();
  },
};

/** Nothing was running, there was one checkpoint, and the branch has been deleted. */
export const LittleToTidy: Story = {
  render: () => <TidiedUp checkpoints={1} into="main" />,
};

/** For everyone else in the session. */
export const ForEveryoneElse: Story = {
  render: () => <WhatStays owner="Sam" />,
};

const files = [
  { path: "src/payments/retry.ts", from: "from turn 5", added: 4, removed: 0 },
  { path: "notes.md", from: "written by you", added: 22, removed: 0 },
];

function Asked() {
  const [open, setOpen] = useState(true);
  return (
    <>
      {merged}
      <NotInMerge files={files} onOpen={fn()} />
      <div>
        <Fold open={open}>
          <LeftOver
            number="#482"
            files={2}
            into="main"
            onMove={() => setOpen(false)}
            onLeave={() => setOpen(false)}
            onThrowAway={() => setOpen(false)}
          />
        </Fold>
        <PromptComposer placeholder="Tell Claude what to do" />
      </div>
    </>
  );
}

/** Two files were changed after the last push. Nothing goes until the person says what to do. */
export const SomethingWouldBeLost: Story = {
  render: () => <Asked />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("group", { name: "Not in the merge" })).toHaveTextContent(
      "2 files +26 −0",
    );
    const card = canvas.getByRole("group", { name: "#482 was merged without 2 of your files" });
    await expect(card).toBeVisible();
    await userEvent.click(within(card).getByRole("button", { name: "Move them to a new session" }));
    await waitFor(() => expect(card).not.toBeInTheDocument());
  },
};

/** The same card, still waiting for an answer, about one file. */
export const OneFileLeft: Story = {
  render: () => <LeftOver number="#482" files={1} into="main" />,
};

/** With no command-line tool it cannot tell, so it asks. */
export const CannotTell: Story = {
  render: () => <WasItMerged number="#482" into="main" />,
};

/** A follow-up says which session it comes after. */
export const FollowUp: Story = {
  render: () => <Follows session="Retry failed payments" number="#482" onOpen={fn()} />,
};

const notices = (kinds: readonly MergeNoticeKind[]): Story => ({
  render: () => (
    <>
      {kinds.map((notice) => (
        <MergeNotice key={notice.kind} notice={notice} onAction={fn()} />
      ))}
    </>
  ),
});

/** How it was merged: by someone else, into another branch, found by fetching, and all of several. */
export const HowItWasMerged = notices([
  {
    kind: "merged-by",
    number: "#482",
    by: "Dev",
    at: "11:20",
    into: "main",
    commit: "b81f6c3",
  },
  { kind: "another-branch", into: "release/2.4", usual: "main" },
  { kind: "found", into: "main" },
  { kind: "all-merged", count: 2 },
]);

/** What the tidying waits for, and a merge that was taken back later. */
export const WhileSomethingIsGoingOn = notices([
  { kind: "turn-running", number: "#482" },
  { kind: "open-in-editor" },
  { kind: "in-use", by: "node, process 4127", size: "1.2 GB" },
  { kind: "reverted", number: "#482", by: "Dev", with: "#491" },
]);
