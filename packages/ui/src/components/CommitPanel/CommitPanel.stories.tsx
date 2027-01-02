import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { CommitNotice, type CommitNoticeKind } from "./CommitNotice.tsx";
import { CommitHookFailed, CommitIdentity, CommitPanel, RenameBranch } from "./CommitPanel.tsx";

const message = {
  title: "Retry failed card payments up to three times",
  body: "Temporary failures are retried after 0.5, 2 and 8 seconds. A declined card stops at once.",
};

const meta = {
  title: "Review/CommitPanel",
  component: CommitPanel,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 420 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "From the changes to a pull request, for one repository. It opens from Open pull request in the Summary. The message is proposed and can be changed, and one button commits, pushes and opens. git is the person’s own: their name, their signing key and their hooks all apply, and a hook is never skipped. When something stops, the notice says what is safe and where it is.",
      },
    },
  },
  args: {
    repository: "acme/storefront",
    writtenBy: "Claude",
    message,
    credit: "Co-authored by Claude",
    files: 3,
    added: 108,
    removed: 4,
    into: "main",
    branches: ["main", "release/2.4"],
    onWriteAgain: fn(),
    onSeeFiles: fn(),
    onSubmit: fn(),
  },
} satisfies Meta<typeof CommitPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The message is ready. */
export const Ready: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("by Claude")).toBeVisible();
    await userEvent.type(canvas.getByRole("textbox", { name: "Description" }), " Tested.");
    // it is the person's now
    await expect(canvas.queryByText("by Claude")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Into: main" }));
    await userEvent.click(await screen.findByRole("option", { name: "release/2.4" }));
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    await userEvent.click(canvas.getByRole("switch", { name: "Open as a draft" }));
    await userEvent.click(canvas.getByRole("button", { name: "Commit, push and open" }));
    await expect(args.onSubmit).toHaveBeenCalledWith({
      title: message.title,
      body: `${message.body} Tested.`,
      into: "release/2.4",
      draft: true,
    });
  },
};

/** The message is being written. The person does not have to wait for it. */
export const Writing: Story = {
  render: () => (
    <CommitPanel
      repository="acme/storefront"
      writtenBy="Claude"
      writing
      files={3}
      added={108}
      removed={4}
      into="main"
      branches={["main"]}
      onWriteAgain={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent(/reading the changes/);
    await expect(canvas.getByRole("button", { name: "Commit, push and open" })).toBeDisabled();
    await userEvent.type(canvas.getByRole("textbox", { name: "Title" }), "Retry cards");
    await expect(canvas.getByRole("button", { name: "Commit, push and open" })).toBeEnabled();
  },
};

/** A title GitHub would cut. It can still be used. */
export const LongTitle: Story = {
  args: {
    message: {
      ...message,
      title: "Retry temporary card failures up to three times before telling the customer about it",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("textbox", { name: "Title" })).toHaveAccessibleDescription(
      /GitHub cuts titles after 72/,
    );
    await expect(canvas.getByRole("button", { name: "Commit, push and open" })).toBeEnabled();
  },
};

/** Commits were made along the way, so there is only the push. */
export const AlreadyCommitted: Story = {
  args: { committed: "3 commits, by you and Claude" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Push and open" }),
    ).toBeVisible();
  },
};

/** Under way: the button says which step. */
export const Pushing: Story = { args: { step: "pushing" } };

/** A push that stopped, with the panel as it was. */
export const PushStopped: Story = {
  args: {
    committed: "1 commit",
    notice: <CommitNotice notice={{ kind: "retrying", seconds: 30, attempt: 2, of: 5 }} />,
  },
};

const save = fn();
/** git does not know who the person is. */
export const WhoAreYou: Story = {
  render: () => <CommitIdentity name="Sam Okafor" onSave={save} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Save and commit" })).toBeDisabled();
    await userEvent.type(canvas.getByRole("textbox", { name: "Email" }), "sam@acme.example");
    await userEvent.click(canvas.getByRole("button", { name: "Only for this repository" }));
    await expect(save).toHaveBeenCalledWith({
      name: "Sam Okafor",
      email: "sam@acme.example",
      everywhere: false,
    });
  },
};

const fix = fn();
/** The person's own hook refused the commit. */
export const HookRefused: Story = {
  render: () => (
    <CommitHookFailed
      hook="pre-commit"
      output={"src/payments/retry.ts\n  11:13  error  Promise is not awaited"}
      onFix={fix}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Fix it with Claude" }),
    );
    await expect(fix).toHaveBeenCalled();
  },
};

const rename = fn();
/** The repository has a rule for branch names. */
export const BranchNameRefused: Story = {
  render: () => (
    <RenameBranch
      repository="acme/storefront"
      refused="atelier/…"
      suggestion="sam/retry-failed-payments"
      rule="Its rule asks for your name first."
      onRename={rename}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Rename and push" }));
    await expect(rename).toHaveBeenCalledWith("sam/retry-failed-payments");
  },
};

const notices = (list: CommitNoticeKind[]) => () => (
  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    {list.map((notice) => (
      <CommitNotice key={notice.kind} notice={notice} />
    ))}
  </div>
);

/** Before there is anything to commit. */
export const BeforeCommitting: Story = {
  render: notices([
    { kind: "write-yourself", why: "Claude Code’s key is out of credit." },
    {
      kind: "template",
      file: ".gitmessage",
      about: "Claude filled in Ticket and Risk. Ticket is a guess.",
    },
    { kind: "nothing-to-open", into: "main" },
    { kind: "no-git" },
  ]),
};

/** While it commits and pushes. Most of these sort themselves out. */
export const OnTheWay: Story = {
  render: notices([
    { kind: "hook-changed-files", hook: "pre-commit", files: 2 },
    { kind: "signing" },
    { kind: "offline" },
    { kind: "retrying", seconds: 30, attempt: 2, of: 5 },
    { kind: "slow", elapsed: "2m 10s", size: "64 MB" },
    { kind: "stopped", commit: "a41c0e7" },
  ]),
};

/** GitHub, or the organization, has a rule against it. */
export const ARuleSaidNo: Story = {
  render: notices([
    { kind: "title-pattern", rule: "The title must start with a ticket, like PAY-128", by: "acme" },
    {
      kind: "file-too-big",
      file: "fixtures/cards.csv",
      size: "142 MB",
      limit: "100 MB",
      prompt: "#1",
    },
    { kind: "single-sign-on", organization: "acme" },
  ]),
};

/** The branch is pushed. */
export const AfterPushing: Story = {
  render: notices([
    { kind: "not-opened" },
    { kind: "already-open", number: "#480", by: "Dev", at: "09:58" },
    { kind: "not-github", host: "git.acme.example" },
    { kind: "no-remote" },
    { kind: "draft-opened", number: "#482" },
  ]),
};
