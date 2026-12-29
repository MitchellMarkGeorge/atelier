import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { AgentMark } from "../AgentPicker/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { TrustAsk } from "../Icon/icons.ts";
import { Markdown } from "../Markdown/index.ts";
import { Terminal } from "../Terminal/index.ts";
import { Steps, TimelineStep, Turn, TurnSummary } from "./TimelineStep.tsx";

const meta = {
  title: "Thread/TimelineStep",
  component: TimelineStep,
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
          "One thing the agent did: read, reasoning summary, file change, command, test run or tool call. A 26px row with the kind's icon, a verb in the past tense, the target in `muted-foreground`, meta on the right and a chevron, over a body when open. A turn's steps are joined by a rail. Verb and target are text, so the icon is decoration, and a failure is stated in words, not only in red.",
      },
    },
  },
} satisfies Meta<typeof TimelineStep>;

export default meta;
type Story = StoryObj<typeof meta>;

const diff = (
  <span>
    <span style={{ color: "var(--diff-add)" }}>+11</span>{" "}
    <span style={{ color: "var(--diff-remove)" }}>−0</span>
  </span>
);

/** Done, with nothing to open: a row, not a button. */
export const Done: Story = {
  args: { kind: "read", verb: "Read", target: "4 files in src/cart, src/wishlist" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button")).not.toBeInTheDocument();
  },
};

/** Live: on `agent-subtle`, with the verb in the present tense. */
export const Live: Story = {
  args: {
    kind: "change",
    verb: "Editing",
    target: "src/cart/EmptyCart.tsx",
    meta: "4s",
    state: "live",
  },
};

/** Failed: the verb and icon are in `danger`, the exit code is in words, and it opens by itself. */
export const Failed: Story = {
  args: {
    kind: "test",
    verb: "Tested",
    target: "pnpm test --filter cart",
    meta: "exit 1 · 9s",
    state: "failed",
    children: (
      <Terminal
        command="pnpm test --filter cart"
        output={"pass  EmptyCart links to /shop\n\nTests  1 failed, 3 passed"}
        state="failed"
        exitCode={1}
        durationMs={9000}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /^Tested/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};

/** Rolled back: struck through, and still readable. */
export const RolledBack: Story = {
  args: { kind: "change", verb: "Edited", target: "src/styles/buttons.css", state: "rolled-back" },
};

/** A tool call, with the trust class that mattered. */
export const ToolCall: Story = {
  args: {
    kind: "tool",
    verb: "Called",
    target: "linear · get_issue SHOP-482",
    meta: (
      <Badge variant="ask">
        <Icon icon={TrustAsk} />
        Ask
      </Badge>
    ),
  },
};

/** A command, opened from the keyboard to what it printed. */
export const Keyboard: Story = {
  args: {
    kind: "command",
    verb: "Ran",
    target: "pnpm typecheck",
    meta: "8s",
    children: (
      <Terminal
        command="pnpm typecheck"
        output={"> tsc --noEmit\nDone in 7.6s"}
        state="finished"
        durationMs={8000}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole("button", { name: /^Ran/ });
    await userEvent.tab();
    await expect(row).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(row).toHaveAttribute("aria-expanded", "true");
  },
};

function OneTurn({ startOpen }: { startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <Turn mark={<AgentMark name="Claude" />}>
      <TurnSummary expanded={open} onClick={() => setOpen(!open)}>
        Worked 2m 14s · 9 steps · 3 files · 21k tokens
      </TurnSummary>
      <Steps open={open}>
        <TimelineStep kind="read" verb="Read" target="4 files in src/cart, src/wishlist" />
        <TimelineStep kind="thought" verb="Thought" target="Reuse Illustration" meta="6s" prose>
          The wishlist already has a basket illustration.
        </TimelineStep>
        <TimelineStep kind="change" verb="Created" target="src/cart/EmptyCart.tsx" meta={diff} />
        <TimelineStep kind="test" verb="Tested" target="pnpm test --filter cart" meta="9s" />
      </Steps>
      <Markdown>I added `EmptyCart` and used it on the cart page and in the mini-cart.</Markdown>
    </Turn>
  );
}

/** Summary: a finished turn is one line, then the agent's reply. */
export const Summary: Story = {
  args: { kind: "read", verb: "Read" },
  render: () => <OneTurn startOpen={false} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("group", { name: "Agent turn" })).toBeVisible();
  },
};

/** Steps: the line opens to one row per step, joined by a rail. */
export const TurnOpen: Story = {
  args: { kind: "read", verb: "Read" },
  render: () => <OneTurn startOpen />,
};

const LIVE = [
  { kind: "read", verb: "Read", target: "src/cart/CartPage.tsx", meta: "1s" },
  { kind: "change", verb: "Created", target: "src/cart/EmptyCart.tsx", meta: diff },
  { kind: "test", verb: "Tested", target: "pnpm test cart", meta: "9s" },
] as const;

function LiveTurn() {
  const [begun, setBegun] = useState(1);
  const done = begun > LIVE.length;
  const [open, setOpen] = useState(true);
  return (
    <>
      <Turn mark={<AgentMark name="Claude" working={!done} />}>
        <TurnSummary expanded={open} onClick={() => setOpen(!open)}>
          {done ? "Worked 2m 14s · 3 steps · 1 file" : "Working"}
        </TurnSummary>
        <Steps open={open}>
          {LIVE.slice(0, begun).map((step, index) => (
            <TimelineStep
              key={step.target}
              {...step}
              state={index === begun - 1 ? "live" : "done"}
            />
          ))}
        </Steps>
        {done && <Markdown>I added `EmptyCart` and used it on the cart page.</Markdown>}
      </Turn>
      <Button
        variant="outline"
        size="sm"
        disabled={done}
        onClick={() => {
          setBegun(begun + 1);
          if (begun === LIVE.length) setOpen(false);
        }}
      >
        {begun === LIVE.length ? "End the turn" : "Next step"}
      </Button>
    </>
  );
}

/**
 * A turn under way: each step opens its own place at the end, and when the turn ends they fold
 * into the line above, so the reply does not jump up to them.
 */
export const StepsArriving: Story = {
  args: { kind: "read", verb: "Read" },
  render: () => <LiveTurn />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Next step" }));
    await userEvent.click(canvas.getByRole("button", { name: "Next step" }));
    await expect(canvas.getByText("pnpm test cart")).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "End the turn" }));
    await waitFor(() => expect(canvas.queryByText("pnpm test cart")).toBeNull());
    // pressed again, they are all there
    await userEvent.click(canvas.getByRole("button", { name: /^Worked/ }));
    await waitFor(() => expect(canvas.getByText("pnpm test cart")).toBeVisible());
  },
};
