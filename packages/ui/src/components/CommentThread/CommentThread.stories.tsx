import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { DiffView } from "../DiffView/index.ts";
import { Tests } from "../Icon/icons.ts";
import {
  CommentActions,
  CommentBox,
  CommentSent,
  CommentThread,
  OwnComment,
  SendToAgent,
  type Comment,
  type CommentAnchor,
} from "./CommentThread.tsx";

const anchor: CommentAnchor = {
  label: "EmptyCart.tsx line 8",
  place: "src/cart/EmptyCart.tsx · line 8",
  onGo: fn(),
};
const comments: Comment[] = [
  {
    id: "1",
    author: { name: "Jonas Weber", presence: 4 },
    time: "10:18",
    body: (
      <>
        Should this be a <code>Link</code> from the router so it does not reload the page?
      </>
    ),
  },
  { id: "2", author: { name: "Sam Okafor", presence: 1 }, time: "10:19", body: "Yes, good catch." },
];

const meta = {
  title: "Review/CommentThread",
  component: CommentThread,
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
          "A conversation between people, anchored to a line, a step or an element. In a shared session comments are for people: writing one starts no agent turn. Only the owner sends a thread to the agent, and sees the prompt first; everyone else can ask the owner to. `CommentBox` is one box for comments, questions and suggested edits, and only its bottom line changes, because it says where this goes and who sees it.",
      },
    },
  },
  args: { anchor, comments },
} satisfies Meta<typeof CommentThread>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open, as the owner sees it: Send to Claude is the primary action. */
export const Open: Story = {
  args: { children: <CommentActions onSend={fn()} onReply={fn()} onResolve={fn()} /> },
  play: async ({ args, canvasElement }) => {
    const thread = within(canvasElement).getByRole("region", {
      name: "Comment thread on EmptyCart.tsx line 8",
    });
    await expect(within(thread).getAllByRole("listitem")).toHaveLength(2);
    await userEvent.click(within(thread).getByRole("button", { name: /src\/cart\/EmptyCart/ }));
    await expect(args.anchor.onGo).toHaveBeenCalled();
    await expect(
      within(thread).getByRole("button", { name: "Send to Claude, this comment" }),
    ).toBeVisible();
  },
};

function Asking() {
  const [asked, setAsked] = useState(false);
  return <CommentActions owner="Sam" asked={asked} onAskOwner={() => setAsked(true)} />;
}

/** Everyone else sees Ask Sam, which marks the thread as waiting for the owner. */
export const NotTheOwner: Story = {
  args: { children: <Asking /> },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Ask Sam" }));
    await expect(canvas.getByRole("button", { name: "Waiting for Sam" })).toBeDisabled();
    await expect(canvas.queryByRole("button", { name: /Send to Claude/ })).toBeNull();
  },
};

const onSendPrompt = fn();

/** Before it goes to the agent, the owner sees the prompt and can change it. */
export const SendingToClaude: Story = {
  args: {
    children: (
      <SendToAgent
        prompt={
          "In src/cart/EmptyCart.tsx, line 8. Jonas: should this be a Link from the router so it does not reload the page? Sam: yes, good catch."
        }
        onSend={onSendPrompt}
        onCancel={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const prompt = canvas.getByRole("textbox", { name: "The prompt that will be sent" });
    await userEvent.type(prompt, " Keep the button’s style.");
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    await expect(onSendPrompt).toHaveBeenCalledWith(
      expect.stringMatching(/^In src.*Keep the button’s style\.$/),
    );
  },
};

/** Sent, and waiting its turn. */
export const Queued: Story = {
  args: {
    sent: <CommentSent state="queued">Sam sent this to Claude · 2nd in the queue</CommentSent>,
  },
};

/** Sent, and the agent is working on it. */
export const Working: Story = {
  args: {
    sent: <CommentSent state="working">Sam sent this to Claude · working on it</CommentSent>,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent("working on it");
  },
};

/** The agent replied: links to the turn and the changed lines, and Resolve is offered. */
export const Replied: Story = {
  args: {
    sent: (
      <CommentSent state="replied">
        Claude replied in <a href="#turn-4">turn 4</a> · <a href="#fix">Show the fix</a>
      </CommentSent>
    ),
    children: <CommentActions replied onResolve={fn()} />,
  },
};

/** A thread sent twice shows both runs. */
export const SentTwice: Story = {
  args: {
    sent: (
      <>
        <CommentSent state="replied">
          Claude replied in <a href="#turn-4">turn 4</a>
        </CommentSent>
        <CommentSent state="working">Sam sent this again · working on it</CommentSent>
      </>
    ),
  },
};

/** Resolved: folded to one line, which opens it again. */
export const Resolved: Story = {
  args: { resolvedBy: "Maya" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const line = canvas.getByRole("button", { name: /Resolved by Maya/ });
    await expect(canvas.queryByText("Yes, good catch.")).toBeNull();
    await userEvent.click(line);
    await expect(canvas.getByText("Yes, good catch.")).toBeVisible();
    await userEvent.click(line);
  },
};

/** Outdated: the line it was on is gone. */
export const Outdated: Story = {
  args: {
    anchor: { label: "EmptyCart.tsx line 8", place: "src/cart/EmptyCart.tsx · was line 8" },
    outdated: true,
  },
};

/** On a step, and with several repositories the anchor names which. */
export const OnAStep: Story = {
  args: {
    anchor: {
      label: "the step Tested pnpm test",
      place: "Step · Tested pnpm test --filter cart",
      icon: Tests,
      repository: "acme/storefront",
    },
    comments: [
      {
        id: "1",
        author: { name: "Noor Haddad", presence: 3 },
        time: "10:25",
        body: "One test failed. Is that the mini-cart?",
      },
    ],
  },
};

const box = {
  onSend: fn(),
  onAddAnother: fn(),
  onPost: fn(),
  onAddToReview: fn(),
  onAskClaude: fn(),
  onCancel: fn(),
};

/** The box while you work alone: it goes to Claude, and several can go as one prompt. */
export const BoxAlone: Story = {
  render: () => <CommentBox mode="alone" {...box} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Send" })).toBeDisabled();
    const field = canvas.getByRole("textbox", { name: "Comment" });
    await userEvent.type(field, "Use the router’s Link");
    await userEvent.click(canvas.getByRole("button", { name: "Add another first" }));
    await expect(box.onAddAnother).toHaveBeenCalledWith({ text: "Use the router’s Link" });
    await expect(field).toHaveValue("");
    await userEvent.type(field, "And say why{Control>}{Enter}{/Control}");
    await expect(box.onSend).toHaveBeenCalledWith({ text: "And say why" });
  },
};

/** The box while reviewing. With @Claude first it asks, and everyone sees the answer. */
export const BoxReviewing: Story = {
  render: () => <CommentBox mode="reviewing" {...box} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Comment" });
    await userEvent.type(field, "This could be shorter");
    await expect(canvas.getByText("Only you, until you submit")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add to review" }));
    await expect(box.onAddToReview).toHaveBeenCalledWith({ text: "This could be shorter" });
    await userEvent.type(field, "@Claude why a new component?");
    await expect(canvas.getByText(/It can answer, not change anything/)).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Post it now" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Ask Claude" }));
    await expect(box.onAskClaude).toHaveBeenCalledWith({ text: "@Claude why a new component?" });
  },
};

/** Suggesting an edit opens the lines inside the box. */
export const SuggestingAnEdit: Story = {
  render: () => (
    <CommentBox mode="reviewing" lines={'  return <a href="/shop">Browse the shop</a>;'} {...box} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Suggest an edit" }));
    const lines = canvas.getByRole("textbox", { name: "Your version of these lines" });
    // the lines as they were are not a suggestion yet
    await expect(canvas.getByRole("button", { name: "Add to review" })).toBeDisabled();
    await userEvent.clear(lines);
    await userEvent.type(lines, '  return <Link to="/shop">Browse the shop</Link>;');
    await expect(canvas.getByRole("button", { name: "Add to review" })).toBeEnabled();
  },
};

/** In a narrow panel, Suggest an edit is a pencil. */
export const NarrowBox: Story = {
  render: () => (
    <div style={{ width: 340 }}>
      <CommentBox mode="reviewing" lines="const a = 1;" {...box} />
    </div>
  ),
};

/** Your own comments while you work alone: no name or picture, and Fixed when done. */
export const YourOwn: Story = {
  render: () => (
    <>
      <OwnComment state="waiting" onEdit={fn()} onRemove={fn()}>
        Use the router’s Link here
      </OwnComment>
      <OwnComment state="fixed" onReply={fn()}>
        Say why the cart is empty
      </OwnComment>
    </>
  ),
};

const patch = `diff --git a/src/cart/EmptyCart.tsx b/src/cart/EmptyCart.tsx
--- a/src/cart/EmptyCart.tsx
+++ b/src/cart/EmptyCart.tsx
@@ -1,3 +1,3 @@
 export function EmptyCart() {
-  return null;
+  return <a href="/shop">Browse the shop</a>;
 }
`;

/** Under the line it is about, in the Changes tab. */
export const InADiff: Story = {
  render: () => (
    <div style={{ height: 420 }}>
      <DiffView
        defaultFilesOpen={false}
        files={[
          {
            path: "src/cart/EmptyCart.tsx",
            patch,
            added: 1,
            removed: 1,
            commentCount: 1,
            comments: [
              {
                side: "additions",
                lineNumber: 2,
                content: (
                  <div style={{ padding: 8 }}>
                    <CommentThread
                      anchor={{ label: "EmptyCart.tsx line 2", place: "Line 2" }}
                      comments={comments}
                    >
                      <CommentActions />
                    </CommentThread>
                  </div>
                ),
              },
            ],
          },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole("region", {
        name: "Comment thread on EmptyCart.tsx line 2",
      }),
    ).toBeVisible();
  },
};
