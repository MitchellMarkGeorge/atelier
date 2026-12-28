import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { AgentPicker } from "../AgentPicker/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, MentionSign, TrustEdit } from "../Icon/icons.ts";
import {
  PromptComposer,
  PromptComposerPill,
  PromptComposerQueue,
  type QueuedPrompt,
} from "./PromptComposer.tsx";

const meta = {
  title: "Thread/PromptComposer",
  component: PromptComposer,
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
          "Where anyone writes: the owner to their agent, everyone to each other. A typing line, the owner's queue, the input, a bar with one add button, the agent picker (or an `@` button for everyone else) and one round button that is Send or Stop, and for the owner a row beneath for what is true of the whole session. Enter sends, or queues while the agent works; Shift+Enter adds a line; Esc stops the owner's agent. The input is a Tiptap editor whose value stays a plain Markdown string: code between backticks, fenced code blocks, lists, links and `@name` mentions show as they will in the thread. Nothing else is read as Markdown and nothing is escaped, so `*`, `_` and `<` are sent as typed. This is a first version: the mention menu, slash commands and the row's own controls come with their components.",
      },
    },
  },
} satisfies Meta<typeof PromptComposer>;

export default meta;
type Story = StoryObj<typeof meta>;

const picker = (
  <AgentPicker
    agents={[{ id: "claude", name: "Claude", account: "Claude Max" }]}
    agent="claude"
    models={[{ id: "medium", name: "Medium" }]}
    model="medium"
  />
);
const add = <IconButton icon={Add} label="Add a file, a mention or a command" size="sm" />;
const owner = {
  placeholder: "Tell Claude what to do, or @ someone",
  agentState: "idle" as const,
  onSubmit: fn(),
  onStop: fn(),
  start: (
    <>
      {add}
      {picker}
    </>
  ),
  below: (
    <Button variant="ghost" size="sm">
      <Icon icon={TrustEdit} />
      Allow edits
    </Button>
  ),
};

/** Empty: Send is quiet and cannot be pressed. */
export const Empty: Story = {
  args: owner,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("textbox", { name: owner.placeholder })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Send" })).toBeDisabled();
  },
};

/** A draft: Send is the primary button. */
export const Draft: Story = {
  args: { ...owner, defaultValue: "Add tests for both places." },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: "Send" })).toBeEnabled();
  },
};

/** Enter sends and clears the input. Shift+Enter adds a line. */
export const Keyboard: Story = {
  args: owner,
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox");
    await userEvent.click(input);
    await userEvent.keyboard("Add tests{Shift>}{Enter}{/Shift}for both places.");
    await expect(input.querySelectorAll("br:not(.ProseMirror-trailingBreak)")).toHaveLength(1);
    await userEvent.keyboard("{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledWith("Add tests\nfor both places.");
    await expect(input).toHaveTextContent("");
  },
};

/** The agent is working, and there is no text: the button is Stop, and so is Esc. */
export const AgentWorking: Story = {
  args: { ...owner, agentState: "working" },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
    await userEvent.click(canvas.getByRole("textbox"));
    await userEvent.keyboard("{Escape}");
    await expect(args.onStop).toHaveBeenCalledTimes(2);
  },
};

/** The agent is working, and there is text: the button adds it to the queue. */
export const AddToQueue: Story = {
  args: { ...owner, agentState: "working", defaultValue: "Then update the changelog." },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: "Add to queue" })).toBeEnabled();
  },
};

/** Only subagents are working: the agent is free, so text is sent straight away. */
export const OnlySubagents: Story = {
  args: { ...owner, agentState: "subagents", defaultValue: "Also check gift cards." },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: "Send" })).toBeEnabled();
  },
};

function Queueing() {
  const [items, setItems] = useState<QueuedPrompt[]>([
    { id: "1", text: "Then update the changelog." },
    { id: "2", text: "Run the whole suite before you finish." },
  ]);
  return (
    <PromptComposer
      {...owner}
      agentState="working"
      onSubmit={(text) => setItems([...items, { id: String(items.length + 1), text }])}
      queue={
        <PromptComposerQueue
          items={items}
          onEdit={fn()}
          onMoveUp={(id) => {
            const at = items.findIndex((item) => item.id === id);
            const next = [...items];
            const [moved] = next.splice(at, 1);
            if (moved) next.splice(at - 1, 0, moved);
            setItems(next);
          }}
          onRemove={(id) => setItems(items.filter((item) => item.id !== id))}
        />
      }
    />
  );
}

/** The queue has items: the owner's pending prompts, in run order, each editable. */
export const Queue: Story = {
  args: owner,
  render: () => <Queueing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      within(canvas.getByRole("list", { name: "Queued prompts" })).getAllByRole("listitem"),
    ).toHaveLength(2);
    await userEvent.click(canvas.getByRole("textbox"));
    await userEvent.keyboard("Push when it is green.{Enter}");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.getByText("Prompt queued, position 3")).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Remove queued prompt 1" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
  },
};

/** A suggestion being sent: its text fills the input, under a pill that can be taken off. */
export const SendingASuggestion: Story = {
  args: {
    ...owner,
    defaultValue: "Make the empty-cart button secondary and change its label to “Browse the shop”.",
    above: (
      <PromptComposerPill onRemove={fn()} removeLabel="Remove Maya’s suggestion">
        Maya’s suggestion
      </PromptComposerPill>
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Remove Maya’s suggestion" }),
    ).toBeVisible();
  },
};

/** A message to people: a note beside Send says what else it does. */
export const MessageToPeople: Story = {
  args: {
    ...owner,
    defaultValue: "@Jonas can you look at the copy?",
    mentions: ["Jonas"],
    note: "Invites Jonas.",
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="mention"]')).toHaveTextContent("@Jonas");
  },
};

const withCode =
  "Rename `cart` to `basket` in @src/cart/MiniCart.tsx:\n```ts\nconst cart = useCart();\n```";

/** Code between backticks, a fenced block and a file mention, shown as they will be in the thread. */
export const CodeAndMentions: Story = {
  args: { ...owner, defaultValue: withCode, mentions: ["src/cart/MiniCart.tsx"] },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox");
    await expect(input.querySelector("pre")).toHaveTextContent("const cart = useCart();");
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Send" }));
    // what is sent is the same string
    await expect(args.onSubmit).toHaveBeenCalledWith(withCode);
  },
};

/** Typing a fence and Enter opens a code block. In it Enter adds a line, and Mod+Enter sends. */
export const TypingACodeBlock: Story = {
  args: owner,
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox");
    await userEvent.click(input);
    await userEvent.keyboard("```ts{Enter}const a = 1;{Enter}const b = 2;");
    await expect(input.querySelector("pre")).toHaveTextContent("const a = 1;");
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await expect(args.onSubmit).toHaveBeenCalledWith("```ts\nconst a = 1;\nconst b = 2;\n```");
  },
};

const guest = {
  placeholder: "Message everyone, or @ your agent",
  onSubmit: fn(),
  start: (
    <>
      {add}
      <IconButton icon={MentionSign} label="Mention someone" size="sm" />
    </>
  ),
};

/** Everyone else's composer: no row beneath, no model, no queue, and no Stop. */
export const EveryoneElse: Story = { args: guest };

/** Asking your own agent: a pill beside Send says who will see the answer. */
export const AskingYourOwnAgent: Story = {
  args: {
    ...guest,
    defaultValue: "@my-agent does this match the design?",
    mentions: ["my-agent"],
    note: <PromptComposerPill>Only me</PromptComposerPill>,
  },
};

/** Someone else is writing. */
export const SomeoneTyping: Story = {
  args: { ...owner, typing: "Maya is writing" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent("Maya is writing");
  },
};

const withList =
  "Before you finish:\n\n- run the whole suite\n- update the changelog\n\nThe steps are in [the guide](https://example.com/releasing).";

/** A list and a link. What is sent is the same Markdown, with nothing escaped. */
export const ListsAndLinks: Story = {
  args: { ...owner, defaultValue: withList },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox");
    await expect(within(input).getAllByRole("listitem")).toHaveLength(2);
    await expect(within(input).getByRole("link", { name: "the guide" })).toBeVisible();
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Send" }));
    await expect(args.onSubmit).toHaveBeenCalledWith(withList);
  },
};

/** Typing "- " starts a list. Enter adds an item, Enter on an empty item leaves it, then sends. */
export const TypingAList: Story = {
  args: owner,
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox");
    await userEvent.click(input);
    await userEvent.keyboard("- one{Enter}two * 2{Enter}");
    await expect(within(input).getAllByRole("listitem")).toHaveLength(3);
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await expect(within(input).getAllByRole("listitem")).toHaveLength(2);
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await expect(args.onSubmit).toHaveBeenCalledWith("- one\n- two * 2");
  },
};
