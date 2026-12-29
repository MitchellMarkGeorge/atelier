import type { ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { DropdownMenuItem, DropdownMenuSeparator } from "../DropdownMenu/index.ts";
import { Tests, TrustEdit } from "../Icon/icons.ts";
import { TopBar, TopBarSpacer, TopBarTitle } from "../TopBar/index.ts";
import {
  DiscardDrafts,
  ReviewActions,
  ReviewPill,
  ReviewRecord,
  type ReviewDraft,
} from "./Review.tsx";
import type { Reviewer } from "./review.ts";

const jonas = { name: "Jonas Weber", presence: 4 } as const;
const dev = { name: "Dev Patel", presence: 5 } as const;

const meta = {
  title: "Review/Review",
  component: ReviewPill,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A review between people, in the strips over the conversation and the code. The owner has a pill that says where it stands, with the worst news first. A reviewer has their verdict beside the code: Submit review, and once what they wanted has come, Changes still wanted and Looks good. A verdict is one message, with every draft in it. An approval is of the code at one checkpoint, and says so.",
      },
    },
  },
  args: { reviewers: [{ ...jonas, verdict: "asked" }], onReviewer: fn() },
  render: (args) => (
    <TopBar>
      <TopBarTitle>Empty cart state</TopBarTitle>
      <TopBarSpacer />
      <ReviewPill {...args}>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Ask someone else…</DropdownMenuItem>
        <DropdownMenuItem>Cancel the request</DropdownMenuItem>
      </ReviewPill>
    </TopBar>
  ),
} satisfies Meta<typeof ReviewPill>;

export default meta;
type Story = StoryObj<typeof meta>;
const owner = (reviewers: Reviewer[], progress = {}): Story => ({
  args: { reviewers, ...progress },
});

/** Asked, and nothing has come back. */
export const Asked: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^Review:\s*Asked Jonas/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /Jonas Weber/ }));
    await expect(args.onReviewer).toHaveBeenCalledWith("Jonas Weber");
  },
};
export const ChangesWanted: Story = owner([{ ...jonas, verdict: "changes", open: 4 }]);
export const CommentsOnly: Story = owner([
  { name: "Maya Lindqvist", presence: 2, verdict: "commented", open: 1 },
]);
/** The agent is working on what they wrote. */
export const BeingFixed: Story = owner([{ ...jonas, verdict: "changes", open: 1 }], { fixing: 3 });
/** All of it is fixed, and waits for them to look. */
export const Fixed: Story = owner([{ ...jonas, verdict: "changes" }], { fixed: 3 });
export const Approved: Story = owner([{ ...jonas, verdict: "approved" }]);
/** The code changed after the approval, so it does not count. */
export const ApprovalOutOfDate: Story = owner([{ ...jonas, verdict: "out-of-date", since: 1 }]);
/** The worst news leads. */
export const SeveralReviewers: Story = {
  ...owner([
    { ...dev, verdict: "approved" },
    { ...jonas, verdict: "changes" },
  ]),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /Review/ })).toHaveTextContent(
      /Jonas wants changes\s*Dev approved/,
    );
  },
};

const drafts: ReviewDraft[] = [
  { id: "a", icon: TrustEdit, place: "retry.ts 7–8", text: "Make the key once, outside the loop" },
  { id: "b", place: "retry.ts 4", text: "Add some randomness to the delays" },
  { id: "c", icon: Tests, place: "Test run", text: "No test for a lost answer" },
];
const submit = fn();
const discard = fn();
const strip = (props: Partial<ComponentProps<typeof ReviewActions>>) => () => (
  <TopBar aria-label="Panel">
    <TopBarSpacer />
    <ReviewActions
      owner="Sam"
      checkpoint="#4"
      onSubmit={submit}
      onDiscard={discard}
      onOpenDraft={fn()}
      {...props}
    />
  </TopBar>
);

/** A reviewer who has written nothing yet. A verdict that wants something has to say what. */
export const Reviewing: Story = {
  render: strip({}),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Submit review" }));
    const form = within(await screen.findByRole("dialog", { name: "Submit your review" }));
    await expect(form.getByRole("radio", { name: /Changes wanted/ })).toBeChecked();
    const send = form.getByRole("button", { name: "Submit review" });
    await expect(send).toBeDisabled();
    await userEvent.type(form.getByRole("textbox"), "The key has to be made once.");
    await userEvent.click(send);
    await expect(submit).toHaveBeenLastCalledWith({
      verdict: "changes",
      note: "The key has to be made once.",
    });
  },
};

/** With drafts, which everyone sees once the review is submitted. */
export const WithDrafts: Story = {
  render: strip({ drafts }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/3 drafts/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Submit review" }));
    const form = within(await screen.findByRole("dialog"));
    await waitFor(() =>
      expect(form.getByRole("list", { name: "3 drafts everyone will see" })).toBeVisible(),
    );
    await userEvent.click(form.getByRole("button", { name: "Submit 3 comments" }));
    await expect(submit).toHaveBeenLastCalledWith({ verdict: "changes", note: "" });
  },
};

/** What they wanted has come: two verdicts, and approving says what is still open. */
export const FixesHaveArrived: Story = {
  render: strip({ said: "fixed", checkpoint: "#6", stillOpen: "Maya’s comment on PayButton.tsx" }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Changes still wanted" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Looks good" }));
    const form = within(await screen.findByRole("dialog", { name: "Say it looks good" }));
    await waitFor(() => expect(form.getByText(/still open/)).toBeVisible());
    await userEvent.click(form.getByRole("button", { name: "Looks good" }));
    await expect(submit).toHaveBeenLastCalledWith({ verdict: "approved", note: "" });
  },
};

/** One approval covers every repository in the session. */
export const SeveralRepositories: Story = {
  render: strip({ said: "fixed", checkpoint: "#6", repositories: 2 }),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Looks good" }));
    await expect(await screen.findByText(/Both repositories, as they are/)).toBeInTheDocument();
  },
};

/** It could not be sent, and nothing that was written is lost. */
export const NotSent: Story = {
  render: strip({ drafts, error: "It was not sent. Check that you are online, then try again." }),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Submit review" }));
    await expect(await screen.findByRole("alert")).toHaveTextContent("It was not sent");
  },
};

/** After asking for changes, until they come. */
export const YouWantChanges: Story = { render: strip({ said: "changes" }) };
/** After approving: at which checkpoint. */
export const YouApproved: Story = { render: strip({ said: "approved", checkpoint: "#6" }) };

export const DiscardingDrafts: Story = {
  render: () => <DiscardDrafts open count={3} onDiscard={discard} />,
  play: async () => {
    const dialog = within(await screen.findByRole("alertdialog", { name: /Discard your 3/ }));
    await userEvent.click(dialog.getByRole("button", { name: "Discard 3 drafts" }));
    await waitFor(() => expect(discard).toHaveBeenCalled());
  },
};

/** What reviews leave in the conversation. One that was replaced or rolled back says so. */
export const InTheConversation: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 560, padding: 24 }}>
      <ReviewRecord reviewer={jonas} verdict="changes" comments={3} replaced="10:47" />
      <ReviewRecord reviewer={jonas} verdict="approved" checkpoint="#6" onOpen={fn()} />
      <ReviewRecord reviewer={dev} verdict="commented" comments={1} onOpen={fn()} />
      <ReviewRecord reviewer={dev} verdict="changes" comments={2} onOpen={fn()} />
      <ReviewRecord reviewer={dev} verdict="approved" checkpoint="#5" rolledBack />
    </div>
  ),
};
