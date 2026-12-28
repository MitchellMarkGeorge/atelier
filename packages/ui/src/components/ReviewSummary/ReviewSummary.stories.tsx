import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Frame } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import {
  OpenPullRequest,
  OpenedPullRequest,
  ReviewSummary,
  SummaryApproval,
  SummaryLine,
  type SummarySections,
} from "./ReviewSummary.tsx";

const showSince = fn();
const sections: SummarySections = {
  intent:
    "Show an empty state on the cart page and in the mini-cart when there are no items (SHOP-482).",
  decisions: (
    <>
      <p>
        One empty state for both places. Its button is secondary and reads “Browse the shop”, from{" "}
        <a href="#comment-1">Maya’s comment on the button</a>.
      </p>
      <p>
        The button uses the router, from <a href="#comment-2">Jonas’s comment on line 8</a>.
      </p>
    </>
  ),
  changed: (
    <p>
      3 files, 92 lines added and 6 removed. <a href="#changes">Open changes</a>
    </p>
  ),
  tested: (
    <SummaryLine kind="passed">
      <a href="#run-3">pnpm test</a> passed at 10:41 · no files changed since
    </SummaryLine>
  ),
  open: (
    <SummaryLine kind="open">
      1 comment unresolved: <a href="#comment-3">Noor, on the acceptance criteria</a>
    </SummaryLine>
  ),
  approvals: (
    <>
      <SummaryApproval
        person={{ name: "Maya Lindqvist", presence: 2 }}
        upTo="#5"
        since="1 turn since"
        onShowSince={showSince}
      />
      <SummaryApproval person={{ name: "Jonas Weber", presence: 4 }} />
    </>
  ),
};

const meta = {
  title: "Review/ReviewSummary",
  component: ReviewSummary,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 680 }}>
        <Frame>
          <Story />
        </Frame>
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Called Summary in the app. The generated account of a session when its owner marks it ready: Intent, Decisions, What changed, Tested, Open and Approvals. Every claim links to its evidence. It becomes the pull request's description, so it is in plain sentences a product manager can read. Opening the pull request is the session's one primary action at this point.",
      },
    },
  },
  args: {
    sections,
    writtenAt: "10:52",
    covers: "checkpoints #1 to #6",
    onRegenerate: fn(),
    children: <OpenPullRequest detail="Pushes feat/empty-cart to origin" onOpen={fn()} />,
  },
} satisfies Meta<typeof ReviewSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Ready: the owner can open the pull request. */
export const Ready: Story = {
  play: async ({ canvasElement }) => {
    const summary = within(canvasElement).getByRole("article", { name: "Summary" });
    await expect(within(summary).getAllByRole("heading", { level: 3 })).toHaveLength(6);
    await userEvent.click(
      within(summary).getByRole("button", {
        name: "1 turn since, show what changed since Maya approved",
      }),
    );
    await expect(showSince).toHaveBeenCalled();
    await expect(within(summary).getByRole("button", { name: "Open pull request" })).toBeVisible();
  },
};

/** Being written: sections appear as they are written, with lines for the rest. */
export const Generating: Story = {
  args: {
    generating: true,
    sections: { intent: sections.intent, decisions: sections.decisions },
    children: <OpenPullRequest detail="Pushes feat/empty-cart to origin" disabled />,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("article")).toHaveAttribute("aria-busy", "true");
  },
};

function Finishing() {
  const [done, setDone] = useState(false);
  return (
    <>
      <ReviewSummary generating={!done} sections={done ? sections : {}} />
      <Button onClick={() => setDone(true)}>Finish</Button>
    </>
  );
}

/** When it is finished, that is said once. */
export const Finished: Story = {
  render: () => <Finishing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Finish" }));
    await expect(await canvas.findByText("The summary is ready")).toBeInTheDocument();
  },
};

/** Out of date: things happened after it was written, and it says how many and where. */
export const Stale: Story = {
  args: { stale: "2 turns since this was written, in acme/storefront." },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/2 turns since/)).toBeVisible();
  },
};

/** The runner is offline: the last summary shows, and it cannot be written again. */
export const RunnerOffline: Story = {
  args: { cannotRegenerate: "Sam’s MacBook is offline." },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Write it again" }),
    ).toHaveAccessibleDescription("Sam’s MacBook is offline.");
  },
};

/** The pull request is open: the foot links to it and says how its checks are. */
export const PullRequestOpen: Story = {
  args: {
    children: (
      <OpenedPullRequest
        number="#1284"
        href="https://github.com/acme/storefront/pull/1284"
        status="Open · checks passing"
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("link", { name: "Pull request #1284, on GitHub" }),
    ).toBeVisible();
  },
};

/** Everyone else can ask the owner to open it. */
export const NotTheOwner: Story = {
  args: { children: <OpenPullRequest owner="Sam" detail="Pushes feat/empty-cart to origin" /> },
  render: ({ onRegenerate: _onRegenerate, ...args }) => <ReviewSummary {...args} />,
};

/** Several repositories: one summary, a line for each, and the button counts what it opens. */
export const SeveralRepositories: Story = {
  args: {
    sections: {
      ...sections,
      changed: (
        <>
          <p>
            acme/storefront: 3 files, 92 added and 6 removed. <a href="#changes-1">Open changes</a>
          </p>
          <p>
            acme/payments-api: 1 file, 14 added. <a href="#changes-2">Open changes</a>
          </p>
        </>
      ),
    },
    children: <OpenPullRequest count={2} detail="Pushes to both origins" />,
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Open 2 pull requests" }),
    ).toBeVisible();
  },
};

/** A failed run says so in words, with an icon. */
export const TestsFailed: Story = {
  args: {
    sections: {
      ...sections,
      tested: (
        <SummaryLine kind="failed">
          <a href="#run-3">pnpm test</a> failed at 10:41 · 2 files changed since
        </SummaryLine>
      ),
    },
  },
};
