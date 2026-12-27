import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Terminal } from "./Terminal.tsx";

const meta = {
  title: "Conversation/Terminal",
  component: Terminal,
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
          "The body of a command step: what ran on the runner and what it printed. A CodeBlock without a header: the command after a `$` prompt, the output, and a footer with how it ended as icon plus words, the duration, and copy or stop. No window chrome. It is read-only: people do not type into the agent's shell. The command's own colours are read as weight and `muted-foreground` only.",
      },
    },
  },
} satisfies Meta<typeof Terminal>;

export default meta;
type Story = StoryObj<typeof meta>;

const ESC = "\u001B";

const passed = `
 ${ESC}[32m✓${ESC}[39m src/cart/EmptyCart.test.tsx ${ESC}[2m(2)${ESC}[22m
 ${ESC}[32m✓${ESC}[39m src/cart/CartPage.test.tsx ${ESC}[2m(1)${ESC}[22m

${ESC}[2m Test Files ${ESC}[22m ${ESC}[1m${ESC}[32m2 passed${ESC}[39m${ESC}[22m (2)
${ESC}[2m      Tests ${ESC}[22m ${ESC}[1m${ESC}[32m3 passed${ESC}[39m${ESC}[22m (3)
`;

/** It ended without an error. */
export const Finished: Story = {
  args: {
    command: "pnpm vitest run src/cart",
    output: passed,
    state: "finished",
    durationMs: 3100,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region", { name: "Output of pnpm vitest run src/cart" });
    await expect(region).toHaveAttribute("tabindex", "0");
    // the escape codes are read, not printed
    await expect(region).not.toHaveTextContent("[32m");
    await expect(canvas.getByText("finished · 3.1s")).toBeVisible();
  },
};

/** Running, seen by someone who may not stop it: a spinner and the time so far. */
export const Running: Story = {
  args: { command: "pnpm install", state: "running", durationMs: 12_000 },
};

/** People with Run trust get Stop. */
export const RunningWithStop: Story = {
  args: { command: "pnpm install", state: "running", durationMs: 12_000, onStop: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Stop" }));
    await expect(args.onStop).toHaveBeenCalledOnce();
  },
};

/** Where the agent sends output live, it shows while the command runs. */
export const RunningWithOutput: Story = {
  args: {
    command: "pnpm install",
    output:
      "Lockfile is up to date, resolution step is skipped\nProgress: resolved 412, reused 398",
    state: "running",
    durationMs: 4200,
    onStop: fn(),
  },
};

/** It ended in an error: the exit code is in words, in `danger`. */
export const Failed: Story = {
  args: {
    command: "git push origin feat/empty-cart",
    output: "remote: Permission to acme/storefront denied.\nfatal: unable to access",
    state: "failed",
    exitCode: 128,
    durationMs: 800,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("exit 128")).toBeVisible();
  },
};

/** A person stopped it. */
export const Stopped: Story = {
  args: {
    command: "pnpm test --watch",
    output: " RERUN  src/cart/MiniCart.tsx",
    state: "stopped",
    stoppedBy: "Sam",
    durationMs: 41_000,
  },
};

/** It printed nothing, so there is nothing to copy. */
export const NoOutput: Story = {
  args: { command: "mkdir -p src/cart", state: "finished", durationMs: 400 },
};

const many = Array.from({ length: 1240 }, (_, index) => `added package ${index + 1}`).join("\n");

/** Long output shows its last 200 lines, with a row for the rest. */
export const Truncated: Story = {
  args: {
    command: "pnpm install --reporter=append-only",
    output: many,
    state: "finished",
    durationMs: 48_000,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region");
    await expect(region).not.toHaveTextContent("added package 1040\n");
    await expect(region).toHaveTextContent("added package 1240");
    await userEvent.click(canvas.getByRole("button", { name: /^Show all 1,240 lines$/ }));
    await expect(region).toHaveTextContent("added package 1 ");
  },
};
