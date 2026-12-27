import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { FileTree, type FileChange } from "./FileTree.tsx";
import styles from "./FileTree.stories.module.css";

const meta = {
  title: "Conversation/FileTree",
  component: FileTree,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className={styles.frame}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    // The tree writes each row's name itself: the file, then its change in words ("CartPage.tsx,
    // 1 added, 1 removed"), with the "+1 −1" beside it hidden from screen readers. axe compares
    // the name with the visible text and cannot see that, so this one rule is off here.
    a11y: { config: { rules: [{ id: "label-content-name-mismatch", enabled: false }] } },
    docs: {
      description: {
        component:
          'The files of the session\'s working tree, or only the ones that changed. Changed files (the default in the Files tab and beside the diff): each file shows `+N −M`, new files "New", deleted files struck through. All files: the repository tree, read through the runner. 24px rows indented 14px per level; a folder with one child folder collapses into a single row ("src/cart"). The rows are drawn by `@pierre/trees`, which renders only those in view and follows the tree pattern for the keyboard. It draws inside a shadow root, themed from the tokens.',
      },
    },
  },
} satisfies Meta<typeof FileTree>;

export default meta;
type Story = StoryObj<typeof meta>;

const changedPaths = [
  "src/cart/EmptyCart.tsx",
  "src/cart/CartPage.tsx",
  "src/cart/MiniCart.tsx",
  "src/cart/CartPlaceholder.tsx",
  "tests/cart.spec.ts",
];

const changes: FileChange[] = [
  { path: "src/cart/", status: "modified", added: 92, removed: 5 },
  { path: "src/cart/EmptyCart.tsx", status: "new" },
  { path: "src/cart/CartPage.tsx", status: "modified", added: 1, removed: 1 },
  { path: "src/cart/MiniCart.tsx", status: "modified", added: 6, removed: 1 },
  { path: "src/cart/CartPlaceholder.tsx", status: "deleted", added: 0, removed: 3 },
  { path: "tests/cart.spec.ts", status: "modified", added: 12, removed: 0 },
];

const allPaths = [
  "src/cart/CartPage.tsx",
  "src/cart/EmptyCart.tsx",
  "src/checkout/pay.ts",
  "src/wishlist/Wishlist.tsx",
  "src/index.ts",
  "package.json",
  "vitest.config.ts",
];

// The tree draws inside a shadow root, which queries from the canvas do not enter.
const tree = async (canvasElement: HTMLElement) => {
  const root = await waitFor(() => {
    const shadow = canvasElement.querySelector("file-tree-container")?.shadowRoot;
    if (!shadow?.querySelector('[role="treeitem"]')) throw new Error("The tree has not drawn yet");
    return shadow;
  });
  const rows = () => [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const row = (name: string) => {
    const found = rows().find((item) => item.textContent.includes(name));
    if (!found) throw new Error(`No row named ${name}`);
    return found;
  };
  return { root, rows, row };
};

/** Only what changed, with the open file selected. "src/cart" is one row. */
export const ChangedFiles: Story = {
  args: {
    paths: changedPaths,
    label: "Changed files",
    changes,
    defaultExpanded: "open",
    selected: "src/cart/EmptyCart.tsx",
  },
  play: async ({ canvasElement }) => {
    const { root, row } = await tree(canvasElement);
    await expect(root.host).toHaveAttribute("aria-label", "Changed files");
    await expect(row("EmptyCart.tsx")).toHaveAttribute("aria-selected", "true");
    await expect(row("EmptyCart.tsx")).toHaveAccessibleName(/EmptyCart\.tsx.*new file/);
    await expect(row("CartPage.tsx")).toHaveTextContent("+1");
    await expect(row("CartPlaceholder.tsx")).toHaveAttribute("data-deleted");
  },
};

/** The whole repository, with a mark on the file the agent is in. */
export const AllFiles: Story = {
  args: {
    paths: allPaths,
    label: "Files",
    defaultExpanded: ["src/", "src/cart/"],
    editing: "src/cart/CartPage.tsx",
  },
  play: async ({ canvasElement }) => {
    const { row } = await tree(canvasElement);
    await expect(row("CartPage.tsx")).toHaveTextContent("●");
  },
};

/** Every folder closed. */
export const Closed: Story = { args: { paths: allPaths, label: "Files" } };

/** Choosing a file opens it in the diff or the file viewer. */
export const Select: Story = {
  args: { paths: allPaths, label: "Files", defaultExpanded: "open", onSelect: fn() },
  play: async ({ args, canvasElement }) => {
    const { row } = await tree(canvasElement);
    await userEvent.click(row("EmptyCart.tsx"));
    await expect(args.onSelect).toHaveBeenCalledWith("src/cart/EmptyCart.tsx");
  },
};

/** Arrow keys follow the tree pattern: down and up, right to open, left to close. */
export const Keyboard: Story = {
  args: { paths: allPaths, label: "Files" },
  play: async ({ canvasElement }) => {
    const { row, rows } = await tree(canvasElement);
    const before = rows().length;
    row("src").focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(row("src")).toHaveAttribute("aria-expanded", "true"));
    await expect(rows().length).toBeGreaterThan(before);
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(row("src")).toHaveAttribute("aria-expanded", "false"));
  },
};

/** A folder whose contents are read from the runner when it opens. */
export const LoadingFolder: Story = {
  args: {
    paths: ["src/checkout/", "src/index.ts"],
    unloaded: ["src/checkout/"],
    label: "Files",
    defaultExpanded: ["src/", "src/checkout/"],
    // it never answers, so the story stays in the loading state
    loadChildren: () => new Promise<readonly string[]>(() => undefined),
  },
};

/** The runner is offline: the tree stays as last seen, and says so. */
export const Stale: Story = {
  args: { paths: allPaths, label: "Files", defaultExpanded: "open", stale: true },
};
