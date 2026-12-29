import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Copy, Regenerate } from "../Icon/icons.ts";
import { RequestReview, ReviewNotice } from "./RequestReview.tsx";

const meta = {
  title: "Review/RequestReview",
  component: RequestReview,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Asking people to review a session. The people already in it come first, and anyone else is found by name, email address or GitHub username. A note says what to look at. The Summary is what they read first, so it is here to be read and edited before they are asked.",
      },
    },
  },
  args: {
    open: true,
    agent: "Claude",
    people: [
      { id: "jonas", name: "Jonas Weber", presence: 4, note: "here now" },
      { id: "maya", name: "Maya Lindqvist", presence: 2, note: "here now" },
      { id: "noor", name: "Noor Haddad", presence: 3, note: "away" },
    ],
    summaryWritten: "10:23",
    onSearch: fn(),
    onReadSummary: fn(),
    onAsk: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof RequestReview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** With the first pass, on by default here: the button says what will happen first. */
export const CheckedFirst: Story = {
  args: { checkFirst: true },
  play: async ({ args }) => {
    const dialog = within(await screen.findByRole("dialog"));
    await userEvent.click(dialog.getByRole("checkbox", { name: /Jonas Weber/ }));
    await userEvent.click(dialog.getByRole("button", { name: "Check, then ask Jonas" }));
    await expect(args.onAsk).toHaveBeenCalledWith(expect.objectContaining({ check: true }));
    await userEvent.click(dialog.getByRole("switch", { name: /Check it first/ }));
    await expect(dialog.getByRole("button", { name: "Ask Jonas to review" })).toBeEnabled();
  },
};

/** The button names who is asked. */
export const Asking: Story = {
  play: async ({ args }) => {
    const dialog = within(await screen.findByRole("dialog", { name: "Ask for a review" }));
    await expect(dialog.getByRole("button", { name: "Ask for a review" })).toBeDisabled();
    await userEvent.click(dialog.getByRole("checkbox", { name: /Jonas Weber/ }));
    await userEvent.type(
      dialog.getByRole("textbox", { name: "What should they look at?" }),
      "Can we ever charge someone twice?",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Ask Jonas to review" }));
    await expect(args.onAsk).toHaveBeenCalledWith({
      people: ["jonas"],
      note: "Can we ever charge someone twice?",
      require: false,
    });
  },
};

/** Searching keeps whoever is ticked already. */
export const FindingSomeone: Story = {
  play: async ({ args }) => {
    const dialog = within(await screen.findByRole("dialog"));
    await userEvent.click(dialog.getByRole("checkbox", { name: /Jonas/ }));
    await userEvent.type(dialog.getByRole("textbox", { name: /Name, email/ }), "maya");
    await expect(args.onSearch).toHaveBeenLastCalledWith("maya");
    await expect(dialog.queryByRole("checkbox", { name: /Noor/ })).toBeNull();
    await userEvent.click(dialog.getByRole("checkbox", { name: /Maya/ }));
    await expect(dialog.getByRole("button", { name: "Ask 2 people to review" })).toBeEnabled();
  },
};

/** Nobody was found. */
export const NobodyFound: Story = {
  args: { people: [] },
  play: async () => {
    await expect(await screen.findByText(/Nobody by that name/)).toBeVisible();
  },
};

/** No Summary yet: the agent writes it when they are asked. */
export const NoSummaryYet: Story = {
  render: ({ open, agent, people }) => <RequestReview open={open} agent={agent} people={people} />,
};

/** The pull request can wait for their approval. */
export const RequiringApproval: Story = { args: { canRequire: true } };

/** They have looked at all of it already. */
export const AlreadyLooked: Story = {
  args: {
    notice: (
      <ReviewNotice notice={{ kind: "already-looked", name: "Jonas Weber", since: "10:38" }} />
    ),
  },
};

/** On its way. */
export const Sending: Story = { args: { asking: true } };

/** It was not sent. */
export const NotSent: Story = {
  args: { error: "Nobody was asked. Check that you are online, then try again." },
};

/** What can be said outside the dialog: nothing to review, and what went wrong afterwards. */
export const Notices: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 520 }}>
      <ReviewNotice notice={{ kind: "nothing-yet" }} />
      <ReviewNotice
        notice={{ kind: "no-summary", name: "Jonas Weber", why: "Anthropic stopped answering." }}
      >
        <Button variant="outline" size="sm">
          <Icon icon={Regenerate} />
          Try again
        </Button>
      </ReviewNotice>
      <ReviewNotice notice={{ kind: "email-bounced", address: "dev@acme.example" }}>
        <Button variant="outline" size="sm">
          <Icon icon={Copy} />
          Copy link
        </Button>
      </ReviewNotice>
    </div>
  ),
};
