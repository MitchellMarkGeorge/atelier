import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { DropdownMenuItem, DropdownMenuSeparator } from "../DropdownMenu/index.ts";
import { PullRequestCard, PullRequestList, PullRequestsNext } from "./PullRequestCard.tsx";
import { PullRequestPill } from "./PullRequestPill.tsx";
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
    await expect(within(card).queryByRole("button", { name: /Fix it/ })).toBeNull();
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
      within(canvasElement).getByRole("button", { name: "Fix it with Claude" }),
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

/** Merged: by whom, when, and as which commit. */
export const Merged: Story = {
  args: {
    pullRequest: { ...base, state: "merged", checks: [] },
    reviewers: [],
    merge: { by: { name: "Sam Okafor", presence: 1 }, at: "12:06", commit: "b81f6c3", from: 3 },
  },
};

/** Closed without merging. */
export const Closed: Story = {
  args: { pullRequest: { ...base, state: "closed", checks: [] }, reviewers: [] },
};

/** GitHub cannot be asked: the last known state, and when it was. */
export const GitHubDisconnected: Story = {
  args: { lastKnown: "GitHub is not connected. This is how it was at 10:52." },
};

const api: PullRequest = {
  ...base,
  id: "117",
  number: "#117",
  repository: "acme/payments-api",
  title: "Return why a card failed",
  into: "release/2.4",
  checks: [{ name: "Build, tests and lint", state: "passed" }],
};
const storefront: PullRequest = {
  ...base,
  id: "482",
  number: "#482",
  repository: "acme/storefront",
  title: "Say when a card is being retried",
  checks: [{ name: "Build, tests and lint", state: "passed" }],
};

/** One for each repository, and one of them could not be opened: its card says why. */
export const OneForEachRepository: Story = {
  render: () => {
    const missing: PullRequest = {
      id: "s",
      repository: "acme/storefront",
      title: "Retry failed card payments",
      state: "not-opened",
    };
    return (
      <>
        <PullRequestCard repository="acme/payments-api" pullRequest={api} />
        <PullRequestCard
          repository="acme/storefront"
          pullRequest={missing}
          problem="GitHub refused the push. Your account can read acme/storefront but not push to it. The commit is safe on this computer."
          onTryAgain={fn()}
          onShowOutput={fn()}
        />
        <PullRequestsNext pullRequests={[api, missing]} />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("group", { name: "acme/storefront" });
    await expect(within(card).getByText("Not opened")).toBeVisible();
    await expect(within(card).getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(
      canvas.getByText("#117 says that another pull request is on its way."),
    ).toBeVisible();
  },
};

/** One of two is merged. Nothing is cleared away until the other is. */
export const OneOfTwoMerged: Story = {
  render: () => {
    const merged: PullRequest = { ...api, state: "merged", checks: [] };
    const all = [merged, { ...storefront, ready: true }];
    return (
      <>
        <div>
          <PullRequestPill pullRequests={all} onCopyLinks={fn()} asked="1m ago" />
        </div>
        <PullRequestCard
          repository="acme/payments-api"
          pullRequest={merged}
          merge={{ by: { name: "Dev" }, at: "11:20", commit: "6fd3b08", from: 1 }}
        />
        <PullRequestCard repository="acme/storefront" pullRequest={storefront} />
        <PullRequestsNext pullRequests={all} />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^Pull requests/ }));
    const menu = within(await screen.findByRole("menu"));
    await expect(menu.getByRole("menuitem", { name: /acme\/storefront/ })).toHaveTextContent(
      "Ready to merge",
    );
    await expect(menu.getByRole("menuitem", { name: "Copy both links" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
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

const openOne = fn();
const three = [
  {
    id: "1",
    number: "#482",
    title: "Store how often an order was retried",
    state: "open",
    into: "main",
    files: 2,
    added: 14,
    removed: 0,
    checks: [{ name: "test", state: "passed" }],
  },
  {
    id: "2",
    number: "#483",
    title: "Retry failed card payments",
    state: "open",
    into: "#482",
    files: 3,
    added: 108,
    removed: 4,
    checks: [{ name: "test", state: "running" }],
  },
  {
    id: "3",
    number: "#484",
    title: "Say when a card is being retried",
    state: "open",
    into: "#483",
    files: 2,
    added: 31,
    removed: 2,
    checks: [{ name: "test", state: "running" }],
  },
] satisfies PullRequest[];

/** In the strip: how many, and the state that needs a person most. Its menu lists them. */
export const PillWithSeveral: Story = {
  render: () => <PullRequestPill pullRequests={three} onOpen={openOne} asked="1m ago" />,
  play: async ({ canvasElement }) => {
    const pill = within(canvasElement).getByRole("button", { name: /Pull requests/ });
    await expect(pill).toHaveTextContent(/3 pull requests\s*Checks running/);
    await userEvent.click(pill);
    await userEvent.click(await screen.findByRole("menuitem", { name: /Retry failed card/ }));
    await expect(openOne).toHaveBeenCalledWith("2");
  },
};

/** The pill for one, by its state. */
export const PillWithOne: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
      {(
        [
          {
            id: "a",
            number: "#482",
            title: "",
            state: "open",
            checks: [{ name: "test", state: "failed" }],
          },
          { id: "b", number: "#482", title: "", state: "changes-requested" },
          { id: "c", number: "#482", title: "", state: "draft" },
          { id: "d", number: "#482", title: "", state: "merged" },
          { id: "e", title: "", state: "not-opened" },
        ] satisfies PullRequest[]
      ).map((item) => (
        <PullRequestPill key={item.id} pullRequests={[item]} />
      ))}
    </div>
  ),
};
