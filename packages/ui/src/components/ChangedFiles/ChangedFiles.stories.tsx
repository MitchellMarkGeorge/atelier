import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { ChangedFiles } from "./ChangedFiles.tsx";

const meta = {
  title: "Thread/ChangedFiles",
  component: ChangedFiles,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 520 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "What a turn changed, under the agent’s reply. Each file opens in Changes, and the last row says whether the tests passed. In a narrow thread the folder is cut first, because the file’s name is what tells rows apart.",
      },
    },
  },
  args: {
    files: [
      { path: "src/payments/charge.ts", added: 9, removed: 4 },
      { path: "src/payments/retry.ts", added: 41, removed: 0, kind: "new" },
      { path: "src/payments/retry.test.ts", added: 58, removed: 0, kind: "new" },
    ],
    tests: { command: "pnpm test payments", passed: true, durationMs: 9000 },
    onOpenFile: fn(),
    onOpenTests: fn(),
  },
} satisfies Meta<typeof ChangedFiles>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestsPassed: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /retry\.ts.*New file/ }));
    await expect(args.onOpenFile).toHaveBeenCalledWith("src/payments/retry.ts");
    await userEvent.click(canvas.getByRole("button", { name: /pnpm test payments passed/ }));
    await expect(args.onOpenTests).toHaveBeenCalled();
  },
};

export const TestsFailed: Story = {
  args: { tests: { command: "pnpm test payments", passed: false, durationMs: 9000 } },
};

/** No tests were run after the change. */
export const FilesAlone: Story = {
  render: ({ files }) => <ChangedFiles files={files} />,
};

/** Many files: the rest are one row away. */
export const ManyFiles: Story = {
  args: {
    files: Array.from({ length: 14 }, (_, index) => ({
      path: `src/orders/step-${index + 1}.ts`,
      added: index + 1,
      removed: index % 3,
      kind: index === 4 ? ("deleted" as const) : ("changed" as const),
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Show 8 more" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(15);
  },
};

/** In a narrow thread. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 280 }}>
        <Story />
      </div>
    ),
  ],
};
