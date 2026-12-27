import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { FileTree, type FileTreeNode } from "./FileTree.tsx";

const meta = {
  title: "Conversation/FileTree",
  component: FileTree,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="card">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'The files of the session\'s working tree, or only the ones that changed. Changed files (the default in the Files tab and beside the diff): each file shows `+N −M`, new files a "New" badge, deleted files struck through. All files: the repository tree, read through the runner. 24px rows indented 14px per level; a folder with one child folder collapses into a single row ("src/cart"). It is a tree to a screen reader, and change stats are part of each row\'s name.',
      },
    },
  },
} satisfies Meta<typeof FileTree>;

export default meta;
type Story = StoryObj<typeof meta>;

const changed: FileTreeNode[] = [
  {
    path: "src",
    name: "src",
    children: [
      {
        path: "src/cart",
        name: "cart",
        change: { status: "modified", added: 92, removed: 5 },
        children: [
          { path: "src/cart/EmptyCart.tsx", name: "EmptyCart.tsx", change: { status: "new" } },
          {
            path: "src/cart/CartPage.tsx",
            name: "CartPage.tsx",
            change: { status: "modified", added: 1, removed: 1 },
          },
          {
            path: "src/cart/MiniCart.tsx",
            name: "MiniCart.tsx",
            change: { status: "modified", added: 6, removed: 1 },
          },
          {
            path: "src/cart/CartPlaceholder.tsx",
            name: "CartPlaceholder.tsx",
            change: { status: "deleted", added: 0, removed: 3 },
          },
        ],
      },
    ],
  },
  {
    path: "tests",
    name: "tests",
    children: [
      {
        path: "tests/cart.spec.ts",
        name: "cart.spec.ts",
        change: { status: "modified", added: 12, removed: 0 },
      },
    ],
  },
];

const all: FileTreeNode[] = [
  {
    path: "src",
    name: "src",
    children: [
      {
        path: "src/cart",
        name: "cart",
        children: [
          { path: "src/cart/CartPage.tsx", name: "CartPage.tsx" },
          { path: "src/cart/EmptyCart.tsx", name: "EmptyCart.tsx" },
        ],
      },
      { path: "src/checkout", name: "checkout", children: [] },
      { path: "src/wishlist", name: "wishlist", children: [] },
    ],
  },
  { path: "package.json", name: "package.json" },
  { path: "vitest.config.ts", name: "vitest.config.ts" },
];

/** Only what changed, with the open file selected. "src/cart" is one row. */
export const ChangedFiles: Story = {
  args: {
    nodes: changed,
    label: "Changed files",
    defaultExpanded: ["src/cart", "tests"],
    selected: "src/cart/EmptyCart.tsx",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("tree", { name: "Changed files" })).toBeVisible();
    await expect(
      canvas.getByRole("treeitem", { name: /^EmptyCart\.tsx\s*, new file/ }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      canvas.getByRole("treeitem", { name: /^src\/cart\s*, 92 added, 5 removed/ }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      canvas.getByRole("treeitem", {
        name: /^CartPlaceholder\.tsx\s*, deleted, 0 added, 3 removed/,
      }),
    ).toHaveAttribute("aria-level", "2");
  },
};

/** The whole repository, with a mark on the file the agent is in. */
export const AllFiles: Story = {
  args: {
    nodes: all,
    label: "Files",
    defaultExpanded: ["src", "src/cart"],
    editing: "src/cart/CartPage.tsx",
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "The agent is editing this file" }),
    ).toBeVisible();
  },
};

/** Every folder closed. */
export const Closed: Story = { args: { nodes: all, label: "Files" } };

/** Choosing a file opens it in the diff or the file viewer. */
export const Select: Story = {
  args: { nodes: all, label: "Files", defaultExpanded: ["src", "src/cart"], onSelect: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("treeitem", { name: "EmptyCart.tsx" }));
    await expect(args.onSelect).toHaveBeenCalledWith("src/cart/EmptyCart.tsx");
  },
};

/** Arrow keys follow the tree pattern: down and up, right to open and step in, left to close. */
export const Keyboard: Story = {
  args: { nodes: all, label: "Files", onSelect: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    const src = canvas.getByRole("treeitem", { name: "src" });
    await expect(src).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(src).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowRight}");
    const cart = canvas.getByRole("treeitem", { name: "cart" });
    await expect(cart).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
    await expect(args.onSelect).toHaveBeenCalledWith("src/cart/CartPage.tsx");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(cart).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(cart).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{End}");
    await expect(canvas.getByRole("treeitem", { name: "vitest.config.ts" })).toHaveFocus();
  },
};

/** A folder being read from the runner. */
export const LoadingFolder: Story = {
  args: {
    nodes: [
      {
        path: "src",
        name: "src",
        children: [
          { path: "src/checkout", name: "checkout", children: [], loading: true },
          { path: "src/index.ts", name: "index.ts" },
        ],
      },
    ],
    label: "Files",
    defaultExpanded: ["src", "src/checkout"],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("treeitem", { name: "checkout" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  },
};

/** The runner is offline: the tree stays as last seen, and says so. */
export const Stale: Story = {
  args: { nodes: all, label: "Files", defaultExpanded: ["src", "src/cart"], stale: true },
};
