import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DiffFile, DiffView, type DiffFileData } from "./DiffView.tsx";
import styles from "./DiffView.stories.module.css";

const meta = {
  title: "Panel/DiffView",
  component: DiffView,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className={styles.pane}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    // The file list is a FileTree, whose rows are named by the tree itself; see its stories.
    a11y: { config: { rules: [{ id: "label-content-name-mismatch", enabled: false }] } },
    docs: {
      description: {
        component:
          "The Changes tab of the output pane: what changed. One bar (what is shown, how many files and the counts, View options, Files), the code under it, and the list of files on the outside edge. A file has a `muted` header that stays at the top while it scrolls: chevron, name, folder, comment count, a word for its state, counts, Viewed. The lines are drawn by `@pierre/diffs`, with the same theme and type as a code block and the file viewer. This is a first version: History, pull requests, several repositories and conflicts come with the components they need.",
      },
    },
  },
} satisfies Meta<typeof DiffView>;

export default meta;
type Story = StoryObj<typeof meta>;

const miniCart = `diff --git a/src/cart/MiniCart.tsx b/src/cart/MiniCart.tsx
--- a/src/cart/MiniCart.tsx
+++ b/src/cart/MiniCart.tsx
@@ -1,9 +1,10 @@
+import { EmptyCart } from "./EmptyCart";
 export function MiniCart() {
   const { items } = useCart();
-  if (!items.length) return null;
+  if (!items.length) return <EmptyCart compact />;
   return (
     <ul className="mini-cart">
       {items.map(renderItem)}
     </ul>
   );
 }
`;

const emptyCart = `diff --git a/src/cart/EmptyCart.tsx b/src/cart/EmptyCart.tsx
new file mode 100644
--- /dev/null
+++ b/src/cart/EmptyCart.tsx
@@ -0,0 +1,7 @@
+import { Illustration } from "../wishlist/Illustration";
+
+// Shown by CartPage and MiniCart when there are no items.
+export function EmptyCart({ compact = false }: { compact?: boolean }) {
+  if (compact) return <p className="empty-cart">Your cart is empty.</p>;
+  return <Illustration name="basket" />;
+}
`;

const placeholder = `diff --git a/src/cart/CartPlaceholder.tsx b/src/cart/CartPlaceholder.tsx
deleted file mode 100644
--- a/src/cart/CartPlaceholder.tsx
+++ /dev/null
@@ -1,3 +0,0 @@
-export function CartPlaceholder() {
-  return null;
-}
`;

const files: DiffFileData[] = [
  { path: "src/cart/MiniCart.tsx", patch: miniCart, added: 2, removed: 1, commentCount: 1 },
  { path: "src/cart/EmptyCart.tsx", patch: emptyCart, status: "new", added: 7 },
  { path: "src/cart/CartPlaceholder.tsx", patch: placeholder, status: "deleted", removed: 3 },
];

// The lines are drawn inside the view's shadow root, which queries from the canvas do not enter.
const drawn = async (canvasElement: HTMLElement, text: string) => {
  await waitFor(
    () => {
      const roots = [...canvasElement.querySelectorAll("diffs-container")];
      const all = roots.map((root) => root.shadowRoot?.textContent ?? "").join("\n");
      return expect(all).toContain(text);
    },
    { timeout: 5000 },
  );
};

function Reviewing({ initial }: { initial: readonly DiffFileData[] }) {
  const [viewed, setViewed] = useState<readonly string[]>([]);
  return (
    <DiffView
      files={initial.map((file) => ({ ...file, viewed: viewed.includes(file.path) }))}
      onViewedChange={(path, on) =>
        setViewed(on ? [...viewed, path] : viewed.filter((item) => item !== path))
      }
    />
  );
}

/** Three files in one column, with the list of files beside them. */
export const Changes: Story = {
  args: { files },
  render: (args) => <Reviewing initial={args.files} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("3 files")).toBeVisible();
    await expect(canvas.getByRole("region", { name: "src/cart/MiniCart.tsx" })).toBeVisible();
    await expect(canvas.getByRole("navigation", { name: "Files" })).toBeVisible();
    await drawn(canvasElement, "return <EmptyCart compact />");
  },
};

/** Ticking Viewed folds the file and quiets its name. */
export const Viewed: Story = {
  args: { files },
  render: (args) => <Reviewing initial={args.files} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("checkbox", { name: "Viewed src/cart/MiniCart.tsx" }));
    await expect(canvas.getByRole("button", { name: /^MiniCart\.tsx/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  },
};

/** View options: before and after side by side. */
export const SideBySide: Story = {
  args: { files: files.slice(0, 1), defaultFilesOpen: false },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "View options" }));
    const menu = within(document.body);
    await userEvent.click(await menu.findByRole("menuitemcheckbox", { name: "Side by side" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu.queryByRole("menu")).toBeNull());
    await drawn(canvasElement, "return null;");
  },
};

/** View options: every file folded to its header. */
export const FoldAll: Story = {
  args: { files },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "View options" }));
    await userEvent.click(
      await within(document.body).findByRole("menuitem", { name: "Fold all files" }),
    );
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /^EmptyCart\.tsx/ })).toHaveAttribute(
        "aria-expanded",
        "false",
      ),
    );
  },
};

/** The Files button closes the list, and the code keeps its place. */
export const FilesClosed: Story = {
  args: { files },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Files" }));
    await expect(canvas.queryByRole("navigation", { name: "Files" })).not.toBeInTheDocument();
  },
};

/** Nothing has changed yet. */
export const Empty: Story = { args: { files: [] } };

const one = (file: DiffFileData) => () => <DiffFile file={file} onViewedChange={fn()} />;

/** The agent is writing the file now. */
export const BeingWritten: Story = {
  args: { files },
  render: one({ ...files[0], path: "src/cart/MiniCart.tsx", writing: true }),
};

/** It changed after the viewer ticked it, so the tick came off. */
export const ChangedSinceViewed: Story = {
  args: { files },
  render: one({ ...files[0], path: "src/cart/MiniCart.tsx", changedSinceViewed: true }),
};

/** A generated file starts folded. */
export const Generated: Story = {
  args: { files },
  render: one({
    path: "pnpm-lock.yaml",
    patch: miniCart,
    status: "generated",
    added: 412,
    removed: 80,
  }),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: /^pnpm-lock\.yaml/ }),
    ).toHaveAttribute("aria-expanded", "false");
  },
};

/** No lines to show: an image says its size. */
export const NoLines: Story = {
  args: { files },
  render: one({ path: "public/cart-empty.png", status: "new", note: "Image, 184 KB" }),
};

/** A thread sits under the line it is about. */
export const WithComment: Story = {
  args: { files },
  render: one({
    ...files[0],
    path: "src/cart/MiniCart.tsx",
    commentCount: 1,
    comments: [
      {
        side: "additions",
        lineNumber: 4,
        content: <p className={styles.comment}>Maya: should this be the compact one everywhere?</p>,
      },
    ],
  }),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByText(/^Maya:/)).toBeVisible(), {
      timeout: 5000,
    });
  },
};

/** Tab reaches a file's header, and Enter folds it. */
export const Keyboard: Story = {
  args: { files },
  render: one({ ...files[0], path: "src/cart/MiniCart.tsx" }),
  play: async ({ canvasElement }) => {
    const header = within(canvasElement).getByRole("button", { name: /^MiniCart\.tsx/ });
    await userEvent.tab();
    await expect(header).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(header).toHaveAttribute("aria-expanded", "false");
  },
};
