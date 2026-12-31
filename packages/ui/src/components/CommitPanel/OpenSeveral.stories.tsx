import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { OpenSeveral } from "./OpenSeveral.tsx";
import { SeveralNotice, type SeveralNoticeKind } from "./SeveralNotice.tsx";

const api = {
  id: "api",
  name: "acme/payments-api",
  files: 3,
  message: {
    title: "Retry failed card payments up to three times",
    body: "Temporary failures are retried after 0.5, 2 and 10 seconds. A declined card still stops at once.",
  },
  into: "release/2.4",
  branches: ["main", "release/2.4"],
};
const storefront = {
  id: "storefront",
  name: "acme/storefront",
  files: 2,
  message: {
    title: "Say when a card is being retried",
    body: "The pay button shows “Still trying your card” while payments-api retries.",
  },
  into: "main",
  branches: ["main", "release/2.4"],
};

const meta = {
  title: "Review/OpenSeveral",
  component: OpenSeveral,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 440 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "From the changes to pull requests, for a session that changed more than one repository. The same as `CommitPanel`, with a message for each and one button for all of them. They are committed first, so that if one is refused nothing is pushed anywhere, then opened together, each with a link to the others.",
      },
    },
  },
  args: {
    repositories: [api, storefront],
    writtenBy: "Claude",
    credited: true,
    onSubmit: fn(),
  },
} satisfies Meta<typeof OpenSeveral>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Both messages are ready. */
export const Ready: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Description, acme/storefront" }),
      " Tested.",
    );
    await userEvent.click(canvas.getByRole("button", { name: /^Commit, push and open both/ }));
    await expect(args.onSubmit).toHaveBeenCalledWith({
      requests: [
        { id: "api", ...api.message, into: "release/2.4" },
        {
          id: "storefront",
          title: storefront.message.title,
          body: `${storefront.message.body} Tested.`,
          into: "main",
        },
      ],
      draft: false,
    });
  },
};

/** One of them should merge first, and both open as drafts. */
export const WhichGoesFirst: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("combobox", { name: /Merge first/ }));
    await userEvent.click(await screen.findByRole("option", { name: "acme/payments-api" }));
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    await userEvent.click(canvas.getByRole("switch", { name: "Open both as drafts" }));
    await userEvent.click(canvas.getByRole("button", { name: /^Commit, push and open both/ }));
    await expect(args.onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ first: "api", draft: true }),
    );
  },
};

const bare = ({ message: _message, ...rest }: typeof api) => rest;

/** Being written. The person can write their own meanwhile. */
export const Writing: Story = {
  args: { repositories: [bare(api), bare(storefront)], writing: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/is reading the changes in both/)).toBeVisible();
  },
};

/** Three repositories, and one message that could not be written: the button waits for it. */
export const OneMessageMissing: Story = {
  args: {
    repositories: [api, bare(storefront), { ...api, id: "docs", name: "acme/docs", files: 1 }],
    notice: (
      <SeveralNotice
        notice={{
          kind: "write-one",
          repository: "acme/storefront",
          why: "Claude ran out of credit after the first.",
        }}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: "Commit, push and open all 3" });
    await expect(button).toBeDisabled();
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Title, acme/storefront" }),
      "Say when a card is being retried",
    );
    await expect(button).toBeEnabled();
  },
};

/** On their way: nothing can be changed. */
export const Pushing: Story = {
  args: { step: "pushing" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("textbox", { name: "Title, acme/payments-api" }),
    ).toHaveAttribute("readonly");
  },
};

const notices = (kinds: readonly SeveralNoticeKind[]): Story => ({
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {kinds.map((notice) => (
        <SeveralNotice key={notice.kind} notice={notice} onAction={fn()} />
      ))}
    </div>
  ),
});

/** Before anything opens, or when only one of them does. */
export const WhenOneIsDifferent = notices([
  { kind: "no-changes", repository: "acme/email-templates" },
  { kind: "hook-refused", hook: "pre-commit", repository: "acme/payments-api" },
  { kind: "another-host", repository: "acme/storefront", host: "GitLab" },
  { kind: "not-visible", repository: "acme/storefront" },
  { kind: "key-found", repository: "acme/payments-api", file: "retry.test.ts", line: 6 },
]);

/** They are open, and something happens to one of them. */
export const AfterTheyOpen = notices([
  { kind: "closed", number: "#482", other: "#117" },
  { kind: "does-not-fit", number: "#117", into: "release/2.4", other: "#482" },
  { kind: "no-answer", repository: "acme/storefront", since: "10:21", other: "acme/payments-api" },
  { kind: "not-pushed", repository: "acme/storefront", files: 1, number: "#482", prompt: "#3" },
]);
