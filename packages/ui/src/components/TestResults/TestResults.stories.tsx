import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { TestResults, TestRun, type TestRunData } from "./TestResults.tsx";

const meta = {
  title: "Conversation/TestResults",
  component: TestRun,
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
          "The test runs in this session: what was run, how it ended, and what it printed. One card per run: a header on `muted` with the command, the duration and time, and a result chip, over the output. Atelier knows the command, whether it ended in an error, how long it took and its output. It does not read test frameworks, so it never shows a number of tests or a list of which failed, and never a pass that is a guess. `TestRun` is one card, the body of a test step; `TestResults` is the list, the whole of the Tests tab.",
      },
    },
  },
} satisfies Meta<typeof TestRun>;

export default meta;
type Story = StoryObj<typeof meta>;

const at = (time: string) => new Date(`2026-03-09T${time}:00`);

const output = [
  ...Array.from({ length: 44 }, (_, index) => `pass  cart case ${index + 1}`),
  "pass  EmptyCart links to /shop",
  "pass  CartPage shows EmptyCart with no items",
  "",
  "Tests  1 failed, 3 passed",
].join("\n");

const run = (over: Partial<TestRunData>): TestRunData => ({
  id: "run",
  command: "pnpm test --filter cart",
  state: "passed",
  startedAt: at("10:12"),
  durationMs: 9000,
  output,
  ...over,
});

/** Only the time so far: the output shows when the run finishes. */
export const Running: Story = {
  args: { run: run({ state: "running", durationMs: 6000 }) },
};

/** Closed until opened. */
export const Passed: Story = {
  args: { run: run({}) },
  play: async ({ canvasElement }) => {
    const header = within(canvasElement).getByRole("button", {
      name: /^pnpm test --filter cart\s*, Passed/,
    });
    await expect(header).toHaveAttribute("aria-expanded", "false");
  },
};

/** Opens by itself at the end of its output, with the exit code. */
export const Failed: Story = {
  args: {
    run: run({ state: "failed", exitCode: 1, durationMs: 11_000, startedAt: at("10:09") }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole("button", { name: /^pnpm test --filter cart\s*, Failed/ });
    await expect(header).toHaveAttribute("aria-expanded", "true");
    await expect(header).toHaveTextContent("exit 1 · 11s");
    const region = canvas.getByRole("region", { name: "Output of pnpm test --filter cart" });
    await expect(region).toHaveTextContent("Tests 1 failed, 3 passed");
    await expect(region).not.toHaveTextContent("cart case 1 ");
  },
};

/** "Show all 48 lines" gives the whole output. */
export const FailedShowAll: Story = {
  args: Failed.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Show all 48 lines" }));
    await expect(canvas.getByRole("region")).toHaveTextContent("cart case 1 ");
  },
};

/** The command hides its result, as a pipe to `tail` does, so Atelier does not say it passed. */
export const Finished: Story = {
  args: {
    run: run({
      state: "finished",
      command: "pnpm test --filter cart | tail -5",
      durationMs: 11_000,
      startedAt: at("10:09"),
      output: "pass  CartPage shows EmptyCart with no items\n\nTests  1 failed, 3 passed",
    }),
  },
};

/** A person stopped it. */
export const Stopped: Story = {
  args: { run: run({ state: "stopped", durationMs: 6000, startedAt: at("10:09"), output: "" }) },
};

/** Enter opens a closed run, and its output can then be reached and scrolled. */
export const Keyboard: Story = {
  args: { run: run({}) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("region")).toBeVisible());
    await userEvent.tab();
    await expect(canvas.getByRole("region")).toHaveFocus();
  },
};

/** The Tests tab: every run in the session. */
export const List: Story = {
  args: { run: run({}) },
  render: () => (
    <TestResults
      runs={[
        run({ id: "3", state: "running", durationMs: 6000 }),
        run({ id: "2", startedAt: at("10:12") }),
        run({ id: "1", state: "failed", exitCode: 1, durationMs: 11_000, startedAt: at("10:09") }),
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(3);
  },
};

/** No runs yet. */
export const Empty: Story = {
  args: { run: run({}) },
  render: () => <TestResults runs={[]} />,
};
