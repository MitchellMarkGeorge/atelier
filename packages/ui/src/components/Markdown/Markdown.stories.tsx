import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Icon } from "../Icon/index.ts";
import { Stop } from "../Icon/icons.ts";
import { Marker, MarkerContent, MarkerIcon } from "../Marker/index.ts";
import type { SourceData } from "../Sources/index.ts";
import { Markdown } from "./Markdown.tsx";

const meta = {
  title: "Conversation/Markdown",
  component: Markdown,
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
          "Renders the agent's Markdown, including while it streams: agent messages, summaries, comments. Headings stop at one level; deeper headings render as bold paragraphs. Links are underlined in the same ink, inline code sits on `muted`, block code is a CodeBlock, quotes have a left rule. People's prompts are plain text, not Markdown. Raw HTML in agent output is not rendered.",
      },
    },
  },
} satisfies Meta<typeof Markdown>;

export default meta;
type Story = StoryObj<typeof meta>;

const files = new Set(["src/cart/EmptyCart.tsx", "src/cart/CartPage.tsx"]);
const resolvePath = (path: string) => (files.has(path) ? `#file=${path}` : undefined);

const sources: SourceData[] = [
  { number: 1, kind: "change", name: "src/cart/EmptyCart.tsx", where: "turn 1", href: "#turn-1" },
];

const prose = `## What changed

I added \`EmptyCart\` and used it on the cart page and in the mini-cart, so both show the same empty state [1]. It reuses the basket illustration from the wishlist.

- New component in \`src/cart/EmptyCart.tsx\`
- [CartPage.tsx](src/cart/CartPage.tsx) renders it when there are no items
- Four tests, one failing in the mini-cart

> “Show an illustration, a heading and a link back to the shop.” · SHOP-482

| Check | Result |
| --- | --- |
| Type check | Passed |
| Unit tests | 3 of 4 passed |
`;

/** Agent prose: a heading, inline code, a citation, a list, a quote and a table. */
export const Complete: Story = {
  args: { children: prose, resolvePath, sources },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 3, name: "What changed" })).toBeVisible();
    await expect(canvas.getByRole("table")).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.getByRole("link", { name: /^Source 1/ })).toBeVisible();
  },
};

const fix = `The fix is one line in the guard:

\`\`\`tsx src/cart/MiniCart.tsx
if (!items.length) return <EmptyCart compact />;
\`\`\`

Running the cart suite again to confirm the mini-cart test now`;

/** Still arriving: a block caret follows the last character. */
export const Streaming: Story = {
  args: { children: fix, streaming: true },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="stream-caret"]')).toBeInTheDocument(),
    );
    await expect(
      within(canvasElement).getByRole("region", { name: "src/cart/MiniCart.tsx" }),
    ).toBeVisible();
  },
};

/** A code fence that has not closed yet renders as text until it does. */
export const StreamingOpenFence: Story = {
  args: {
    children: "The fix is one line in the guard:\n\n```tsx\nif (!items.length) return <Empty",
    streaming: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("region")).not.toBeInTheDocument();
    await expect(canvas.getByText(/```tsx/)).toBeVisible();
  },
};

/** Stopped part-way: the text ends where it was, and a marker follows. */
export const Interrupted: Story = {
  args: { children: "Running the cart suite again to confirm the mini-cart test now" },
  render: (args) => (
    <>
      <Markdown {...args} />
      <Marker>
        <MarkerIcon>
          <Icon icon={Stop} />
        </MarkerIcon>
        <MarkerContent>Stopped by Sam</MarkerContent>
      </Marker>
    </>
  ),
};

const headings = `# Summary

The cart has one empty state now.

## Tests

Three of four pass.

### Still failing

The mini-cart test.
`;

/** Headings stop at one level: the deeper ones are bold paragraphs. */
export const Headings: Story = {
  args: { children: headings },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("heading")).toHaveLength(1);
    await expect(canvas.getByText("Tests").tagName).toBe("STRONG");
  },
};

const links = `The runner knows \`src/cart/EmptyCart.tsx\`, so the path opens the file. It does not know \`src/cart/Missing.tsx\`.

The change follows the [pull request guide](https://github.com/acme/storefront/blob/main/CONTRIBUTING.md), and https://vitest.dev/guide/ names itself.`;

/** A path the runner knows opens the file. An outside link says where it goes. */
export const Links: Story = {
  args: { children: links, resolvePath, onOpenPath: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("link", { name: "src/cart/EmptyCart.tsx" }));
    await expect(args.onOpenPath).toHaveBeenCalledWith("src/cart/EmptyCart.tsx");
    await expect(
      canvas.getByRole("link", { name: /^pull request guide\s*\(github\.com\)$/ }),
    ).toHaveAttribute("target", "_blank");
    await expect(canvas.getAllByRole("link")).toHaveLength(3);
  },
};

const lists = `1. Move the empty state into its own component
2. Use it in both carts
   - the cart page
   - the mini-cart, in its compact form
3. Run the cart suite

- [x] Component
- [ ] Mini-cart test`;

/** Numbered, nested and task lists. */
export const Lists: Story = { args: { children: lists } };

const unsafe = `This is text, not markup: <script>alert(1)</script> and <b>bold</b>.

![A screenshot of the empty cart](https://example.com/cart.png)`;

/** Raw HTML is never rendered, and an image from outside the session's preview is not shown. */
export const Untrusted: Story = {
  args: { children: unsafe, imageOrigin: "http://localhost:5173" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("script, b, img")).not.toBeInTheDocument();
    await expect(
      within(canvasElement).getByText("Image not shown: A screenshot of the empty cart"),
    ).toBeVisible();
  },
};
