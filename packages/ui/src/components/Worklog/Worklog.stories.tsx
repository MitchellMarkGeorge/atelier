import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Frame } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import { CodeSnippet } from "../CodeBlock/index.ts";
import { Terminal } from "../Terminal/index.ts";
import { Worklog, type WorklogTurn } from "./Worklog.tsx";

const turns: WorklogTurn[] = [
  {
    id: "1",
    checkpoint: 1,
    prompt: "Build the empty state for the cart page",
    time: "10:02",
    durationMs: 134_000,
    steps: [
      { id: "read", kind: "read", verb: "Read", target: "4 files in src/cart", meta: "1s" },
      {
        id: "thought",
        kind: "thought",
        verb: "Thought",
        target: "one component for page and mini-cart",
        meta: "6s",
        prose: true,
        children:
          "The wishlist already has the basket illustration. One component keeps both places the same.",
      },
      {
        id: "create",
        kind: "change",
        verb: "Created",
        target: "src/cart/EmptyCart.tsx",
        meta: "6s",
        children: (
          <CodeSnippet
            language="tsx"
            label="EmptyCart.tsx"
            code={
              'export function EmptyCart() {\n  return <a href="/shop">Continue shopping</a>;\n}'
            }
          />
        ),
      },
      {
        id: "typecheck",
        kind: "command",
        verb: "Ran",
        target: "pnpm typecheck",
        meta: "8s",
        children: (
          <Terminal command="pnpm typecheck" output="Done" state="finished" durationMs={7800} />
        ),
      },
    ],
  },
  {
    id: "2",
    checkpoint: 2,
    prompt: "Add tests for both places",
    time: "10:06",
    durationMs: 21_000,
    steps: [
      {
        id: "tests",
        kind: "change",
        verb: "Created",
        target: "src/cart/EmptyCart.test.tsx",
        meta: "9s",
      },
      {
        id: "run",
        kind: "test",
        verb: "Running",
        target: "pnpm test --filter cart",
        meta: "9s",
        state: "live",
      },
    ],
  },
];

const meta = {
  title: "Thread/Worklog",
  component: Worklog,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 560 }}>
        <Frame>
          <div style={{ height: 440 }}>
            <Story />
          </div>
        </Frame>
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Every step the agent took, in a tab beside the conversation, for someone who wants more than the conversation shows. The conversation stays short for everyone, so one screen suits an engineer and a product manager. How much to show is each reader's own choice. It follows the newest step while the reader is at its end.",
      },
    },
  },
  args: { turns, onDetailChange: fn(), onGoToTurn: fn() },
} satisfies Meta<typeof Worklog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One line for each step. A turn's heading goes to it in the conversation. */
export const StepsLevel: Story = {
  name: "Steps",
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(6);
    await userEvent.click(canvas.getByRole("button", { name: "Add tests for both places" }));
    await expect(args.onGoToTurn).toHaveBeenCalledWith("2");
    await userEvent.click(canvas.getByRole("radio", { name: "Full" }));
    await expect(args.onDetailChange).toHaveBeenCalledWith("full");
    await expect(canvas.getByText(/One component keeps both places/)).toBeVisible();
    await userEvent.click(canvas.getByRole("radio", { name: "Steps" }));
    await expect(canvas.queryByText(/One component keeps both places/)).toBeNull();
  },
};

/** One line for each turn. */
export const Summary: Story = {
  args: { defaultDetail: "summary" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("listitem")).toBeNull();
    await expect(canvas.getByText("2m 14s · 4 steps")).toBeVisible();
  },
};

/** Everything open: the thinking, what went in and what came out. */
export const Full: Story = { args: { defaultDetail: "full" } };

const long: WorklogTurn[] = Array.from({ length: 8 }, (_, index) => ({
  id: `turn-${index}`,
  checkpoint: index + 1,
  prompt: `Prompt ${index + 1}`,
  time: "10:02",
  durationMs: 9000,
  steps: [1, 2, 3].map((step) => ({
    id: `turn-${index}-${step}`,
    kind: "read" as const,
    verb: "Read",
    target: `file ${step}`,
  })),
}));

function Following() {
  const [shown, setShown] = useState(long.slice(0, 6));
  return (
    <>
      <Button size="sm" onClick={() => setShown(long.slice(0, shown.length + 1))}>
        Next turn
      </Button>
      <Worklog turns={shown} />
    </>
  );
}

/** It follows the newest step, unless the reader has scrolled up. */
export const FollowsTheNewest: Story = {
  render: () => <Following />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region", { name: "Worklog" });
    const left = () => region.scrollHeight - region.scrollTop - region.clientHeight;
    await expect(left()).toBeLessThan(2);
    await userEvent.click(canvas.getByRole("button", { name: "Next turn" }));
    await expect(left()).toBeLessThan(2);
    region.scrollTop = 0;
    region.dispatchEvent(new Event("scroll"));
    await userEvent.click(canvas.getByRole("button", { name: "Next turn" }));
    await expect(region.scrollTop).toBe(0);
  },
};
