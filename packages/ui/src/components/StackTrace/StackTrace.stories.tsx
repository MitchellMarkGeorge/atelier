import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { StackTrace, frameLocation, type StackFrame } from "./StackTrace.tsx";

const meta = {
  title: "Conversation/StackTrace",
  component: StackTrace,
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
          'An error and where it came from, with the project\'s own frames made obvious. A CodeBlock whose first line is the error type and message in `danger`, medium weight. Frames in the project are underlined links that open the file at that line; library frames are `muted-foreground` and collapsed to a count. "Ask the agent to fix" queues a prompt quoting the message and the top project frame.',
      },
    },
  },
} satisfies Meta<typeof StackTrace>;

export default meta;
type Story = StoryObj<typeof meta>;

const library = (name: string, line: number): StackFrame => ({
  fn: name,
  path: "node_modules/react-dom/cjs/react-dom.development.js",
  line,
  inProject: false,
});

const frames: StackFrame[] = [
  { path: "src/cart/MiniCart.test.tsx", line: 18, column: 34, inProject: true },
  { path: "src/cart/MiniCart.tsx", line: 22, column: 10, inProject: true },
  library("renderWithHooks", 16_305),
  ...Array.from({ length: 14 }, (_, index) => library("performUnitOfWork", 26_000 + index)),
];

const args = {
  title: "MiniCart shows EmptyCart with no items",
  message: "AssertionError: expected null to be an element",
  frames,
  frameHref: (frame: StackFrame) => `#${frameLocation(frame)}`,
};

/** Library frames are folded to a count. */
export const Collapsed: Story = {
  args: { ...args, onAskToFix: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("link", { name: "src/cart/MiniCart.tsx:22:10" })).toBeVisible();
    await expect(canvas.getByText(/… 14 more library frames/)).toBeVisible();
  },
};

/** "Show library frames" lists every one. */
export const AllFrames: Story = {
  args: { ...args, onAskToFix: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Show library frames" }));
    await expect(canvas.getByRole("button", { name: "Hide library frames" })).toBeVisible();
    await expect(canvas.getAllByText(/performUnitOfWork/)).toHaveLength(14);
  },
};

/** A project frame opens the file at that line in the output pane. */
export const OpenFrame: Story = {
  args: { ...args, onOpenFrame: fn() },
  play: async ({ args: { onOpenFrame }, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("link", { name: "src/cart/MiniCart.test.tsx:18:34" }),
    );
    await expect(onOpenFrame).toHaveBeenCalledWith(frames[0]);
  },
};

/** The action queues a prompt for the agent. */
export const AskToFix: Story = {
  args: { ...args, onAskToFix: fn() },
  play: async ({ args: { onAskToFix }, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Ask the agent to fix" }),
    );
    await expect(onAskToFix).toHaveBeenCalledOnce();
  },
};

/** The error came with no frames. */
export const NoSource: Story = {
  args: { message: "Error: connect ECONNREFUSED 127.0.0.1:5432", frames: [] },
};

/** With no title, copy shows on hover, as on a plain code block. */
export const Untitled: Story = {
  args: { message: args.message, frames: frames.slice(0, 3), frameHref: args.frameHref },
};
