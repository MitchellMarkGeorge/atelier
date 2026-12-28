import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { DropdownMenuItem, DropdownMenuSeparator } from "../DropdownMenu/index.ts";
import { PullRequestCard, PullRequestList } from "./PullRequestCard.tsx";
import type { PullRequest } from "./pullRequests.ts";

const base: PullRequest = {
  id: "1284",
  number: "#1284",
  title: "Empty state for cart and mini-cart",
  state: "open",
  href: "https://github.com/acme/storefront/pull/1284",
  from: "feat/empty-cart",
  into: "main",
  checks: [
    { name: "Tests", state: "running", detail: "2m" },
    { name: "Lint and types", state: "passed" },
  ],
};

const meta = {
  title: "Review/PullRequestCard",
  component: PullRequestCard,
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
          "The pull request that came out of a session, and whether it is moving. Its state, checks and reviewers are words as well as icons. With several repositories there is one card for each, titled with its repository; three or more in one repository fold into one card of rows (`PullRequestList`). `describePullRequests` gives the words for the pill in the strip.",
      },
    },
  },
  args: {
    pullRequest: base,
    reviewers: [{ name: "Maya Lindqvist", presence: 2, words: "Review requested" }],
  },
} satisfies Meta<typeof PullRequestCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open, with checks running. */
export const ChecksRunning: Story = {
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("group", {
      name: "Empty state for cart and mini-cart",
    });
    await expect(within(card).getByText("Tests running")).toBeVisible();
    await expect(within(card).getByRole("link", { name: "View on GitHub, #1284" })).toHaveAttribute(
      "href",
      base.href,
    );
    await expect(within(card).queryByRole("button", { name: /fix the checks/ })).toBeNull();
  },
};

/** Every check passed. */
export const ChecksPassed: Story = {
  args: {
    pullRequest: {
      ...base,
      checks: [
        { name: "Tests", state: "passed", detail: "4m" },
        { name: "Lint and types", state: "passed" },
      ],
    },
    reviewers: [{ name: "Maya Lindqvist", presence: 2, words: "Approved" }],
  },
};

/** One failed: Claude can be asked to fix it. */
export const ChecksFailed: Story = {
  args: {
    pullRequest: {
      ...base,
      checks: [
        { name: "Tests", state: "failed", detail: "4m" },
        { name: "Lint and types", state: "passed" },
      ],
    },
    onFixChecks: fn(),
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Ask Claude to fix the checks" }),
    );
    await expect(args.onFixChecks).toHaveBeenCalled();
  },
};

/** A draft. */
export const Draft: Story = {
  args: { pullRequest: { ...base, state: "draft", checks: [] }, reviewers: [] },
};

/** A reviewer asked for changes. */
export const ChangesRequested: Story = {
  args: {
    pullRequest: { ...base, state: "changes-requested" },
    reviewers: [{ name: "Jonas Weber", presence: 4, words: "Asked for changes" }],
  },
};

/** Merged. */
export const Merged: Story = {
  args: { pullRequest: { ...base, state: "merged", checks: [] }, reviewers: [] },
};

/** Closed without merging. */
export const Closed: Story = {
  args: { pullRequest: { ...base, state: "closed", checks: [] }, reviewers: [] },
};

/** GitHub cannot be asked: the last known state, and when it was. */
export const GitHubDisconnected: Story = {
  args: { lastKnown: "GitHub is not connected. This is how it was at 10:52." },
};

/** One for each repository, and one of them could not be opened: its card says why. */
export const OneForEachRepository: Story = {
  render: () => (
    <>
      <PullRequestCard
        repository="acme/payments-api"
        pullRequest={{
          ...base,
          id: "117",
          number: "#117",
          title: "Return why a card failed",
          checks: [{ name: "Build, tests and lint", state: "passed" }],
        }}
      />
      <PullRequestCard
        repository="acme/storefront"
        pullRequest={{ id: "s", title: "Retry failed card payments", state: "not-opened" }}
        problem="GitHub refused the push. Your account can read acme/storefront but not push to it."
        onTryAgain={fn()}
        onShowOutput={fn()}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("group", { name: "acme/storefront" });
    await expect(within(card).getByText("Not opened")).toBeVisible();
    await expect(within(card).getByRole("button", { name: "Try again" })).toBeVisible();
  },
};

const passed: PullRequest["checks"] = [{ name: "Tests", state: "passed" }];
const stacked: PullRequest[] = [
  {
    ...base,
    id: "482",
    number: "#482",
    title: "Store how often an order was retried",
    into: "main",
    files: 2,
    added: 14,
    checks: passed,
  },
  {
    ...base,
    id: "483",
    number: "#483",
    title: "Retry failed card payments",
    into: "#482",
    files: 3,
    added: 108,
    removed: 4,
    checks: [
      { name: "Tests", state: "failed" },
      { name: "Build and lint", state: "passed" },
    ],
  },
  {
    ...base,
    id: "484",
    number: "#484",
    title: "Say when a card is being retried",
    into: "#483",
    files: 2,
    added: 31,
    removed: 2,
    checks: [{ name: "Tests", state: "running" }],
  },
];
const eslint: PullRequest = {
  ...base,
  id: "491",
  number: "#491",
  title: "Update eslint",
  files: 2,
  added: 6,
  removed: 6,
  checks: passed,
};
const fix = fn();

/** Several in one repository: a row each. The one that needs you is open. */
export const SeveralInOneRepository: Story = {
  render: () => (
    <PullRequestList
      stacked={stacked}
      separate={[eslint]}
      openedBy="Opened by Claude"
      onFixChecks={fix}
      onShowLog={fn()}
      menu={() => (
        <>
          <DropdownMenuItem>See its changes</DropdownMenuItem>
          <DropdownMenuItem>Copy the link</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Not part of this session</DropdownMenuItem>
        </>
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole("list", { name: "Built on each other, merge in this order" });
    await expect(within(list).getByRole("button", { name: /^Retry failed/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Fix it with Claude" }));
    await expect(fix).toHaveBeenCalledWith("483");
    const quiet = canvas.getByRole("button", { name: /^Update eslint/ });
    await expect(quiet).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(quiet);
    await expect(canvas.getByRole("link", { name: "View on GitHub, #491" })).toBeVisible();
    await userEvent.click(quiet);
    await userEvent.click(canvas.getByRole("button", { name: "More, #482" }));
    await waitFor(() =>
      expect(
        within(document.body).getByRole("menuitem", { name: "Not part of this session" }),
      ).toBeVisible(),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
  },
};

/** With only one kind there are no headings. Some are merged, and none is cleared away yet. */
export const SomeMerged: Story = {
  render: () => (
    <PullRequestList
      stacked={stacked.map((item, index) => ({
        ...item,
        state: index === 0 ? ("merged" as const) : item.state,
        checks: passed,
      }))}
      openedBy="Opened by Claude"
    />
  ),
  play: async ({ canvasElement }) => {
    // with no menu, a row reaches both edges of its card
    const canvas = within(canvasElement);
    const row = canvas.getByRole("button", { name: /^Store how often/ }).getBoundingClientRect();
    const list = canvas.getByRole("list", { name: "Pull requests" }).getBoundingClientRect();
    await expect(row.right).toBe(list.right);
    await expect(row.left).toBe(list.left);
  },
};
