import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AgentMark } from "../AgentPicker/index.ts";
import { FileViewer } from "./FileViewer.tsx";
import styles from "./FileViewer.stories.module.css";

const meta = {
  title: "Panel/FileViewer",
  component: FileViewer,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className={styles.pane}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Reads a file from the session's worktree in the output pane. A bar with the path, a File or Changes toggle and copy path; the file, numbered, filling the pane; a footer saying who is editing it now and the focused line. Read-only on purpose: to change a line, people comment on it or open the worktree in their own editor. The file is drawn by the `File` view of `@pierre/diffs`, with the same theme and type as a code block and a diff.",
      },
    },
  },
} satisfies Meta<typeof FileViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

const contents = `export function MiniCart() {
  const { items } = useCart();
  if (!items.length) return <EmptyCart compact />;
  return (
    <ul className="mini-cart">
      {items.map(renderItem)}
    </ul>
  );
}
`;

const path = "src/cart/MiniCart.tsx";

// The file is drawn inside the view's shadow root, which queries from the canvas do not enter.
const drawn = async (canvasElement: HTMLElement, text: string) => {
  await waitFor(
    () =>
      expect(canvasElement.querySelector("diffs-container")?.shadowRoot?.textContent).toContain(
        text,
      ),
    { timeout: 5000 },
  );
};

/** A file, numbered, with the toggle to its changes. */
export const Shown: Story = {
  args: { path, contents, view: "file", onViewChange: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: path })).toBeVisible();
    await drawn(canvasElement, "export function MiniCart()");
    await userEvent.click(canvas.getByRole("radio", { name: "Changes" }));
    await expect(args.onViewChange).toHaveBeenCalledWith("changes");
  },
};

/** The agent is editing it: the footer says so, and names the focused line. */
export const AgentEditing: Story = {
  args: {
    path,
    contents,
    line: 3,
    editing: (
      <>
        <AgentMark name="Claude" size="sm" />
        Claude is editing this file
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
      "Claude is editing this file",
    );
  },
};

/** Loading: a skeleton in the shape of code. */
export const Loading: Story = { args: { path, state: "loading" } };

/** Binary or too large: it says so, and the owner can open it in their editor. */
export const Unreadable: Story = {
  args: {
    path: "public/hero.png",
    state: "unreadable",
    reason: "This file is binary, so there is nothing to read here.",
    onOpenInEditor: fn(),
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Open in editor" }));
    await expect(args.onOpenInEditor).toHaveBeenCalledOnce();
  },
};

/** Deleted in this session. */
export const Deleted: Story = { args: { path: "src/cart/CartPlaceholder.tsx", state: "deleted" } };

/** The runner is offline: the last synced copy, marked as such. */
export const Stale: Story = { args: { path, contents, stale: true } };

/** Tab reaches copy path, then the file, so the keyboard can scroll it. */
export const Keyboard: Story = {
  args: { path, contents },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Copy path" })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("group", { name: "File contents" })).toHaveFocus();
  },
};
