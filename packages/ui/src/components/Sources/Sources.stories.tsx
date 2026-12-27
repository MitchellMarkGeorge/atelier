import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Markdown } from "../Markdown/index.ts";
import { Citation, Sources, type SourceData } from "./Sources.tsx";

const meta = {
  title: "Conversation/Sources",
  component: Sources,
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
          "Links a claim in generated text to the evidence in the session. Inline, a small numbered pill after the sentence it supports; as a list, the same numbers with an icon for the kind of evidence, its name and where it lives. Evidence is always inside the session: a diff hunk, a step, a test, a comment, a linked ticket. A citation is a link named by its target, not by the bare number.",
      },
    },
  },
} satisfies Meta<typeof Sources>;

export default meta;
type Story = StoryObj<typeof meta>;

const sources: SourceData[] = [
  {
    number: 1,
    kind: "change",
    name: "src/cart/EmptyCart.tsx",
    where: "turn 1",
    href: "#turn-1",
    excerpt: "Shown by CartPage and MiniCart when there are no items.",
  },
  {
    number: 2,
    kind: "ticket",
    name: "SHOP-482 · Empty cart state",
    where: "Linear",
    href: "#shop-482",
  },
  {
    number: 3,
    kind: "test",
    name: "MiniCart shows EmptyCart with no items",
    where: "failed",
    href: "#run-2",
  },
  {
    number: 4,
    kind: "step",
    name: "Ran pnpm test --filter cart",
    where: "turn 2",
    href: "#step-9",
  },
  { number: 5, kind: "comment", name: "Maya on CartPage.tsx line 14", href: "#comment-3" },
];

/** The list under a summary. */
export const List: Story = {
  args: { sources },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(5);
    await expect(
      canvas.getByRole("link", { name: /^Source 1\s*: src\/cart\/EmptyCart.tsx\s*, turn 1$/ }),
    ).toBeVisible();
  },
};

/** Choosing one opens the output pane or scrolls the thread to the evidence. */
export const Open: Story = {
  args: { sources, onOpen: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("link", { name: /^Source 2/ }));
    await expect(args.onOpen).toHaveBeenCalledWith(sources[1]);
  },
};

/** Inline, after the sentences they support. */
export const Inline: Story = {
  args: { sources },
  render: (args) => (
    <Markdown sources={args.sources}>
      Both carts now share one empty state [1], and the copy follows the ticket [2]. One test still
      fails [3].
    </Markdown>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("link", {
        name: /^Source 3\s*: MiniCart shows EmptyCart with no items, failed$/,
      }),
    ).toBeVisible();
  },
};

/** Hovering a pill shows a card with what the source is and where it lives. */
export const Hover: Story = {
  args: { sources },
  render: (args) => {
    const [first] = args.sources;
    return <p>The cart page uses it {first && <Citation source={first} />}.</p>;
  },
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole("link"));
    const card = await waitFor(() => {
      const found = document.querySelector('[data-slot="hover-card-content"]');
      if (!found) throw new Error("The card has not opened yet");
      return found;
    });
    await expect(card).toHaveTextContent("src/cart/EmptyCart.tsx");
    await expect(card).toHaveTextContent("turn 1");
    await expect(card).toHaveTextContent("Shown by CartPage and MiniCart");
  },
};

/** One pill by itself, reached by Tab. */
export const Focus: Story = {
  args: { sources },
  render: (args) => {
    const [first] = args.sources;
    return <p>The cart page uses it {first && <Citation source={first} />}.</p>;
  },
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("link")).toHaveFocus();
  },
};
