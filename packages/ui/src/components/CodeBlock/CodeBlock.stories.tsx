import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, spyOn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Card, CardContent } from "../Card/index.ts";
import { CodeBlock, CodeBlockContent, CodeSnippet } from "./CodeBlock.tsx";

const meta = {
  title: "Conversation/CodeBlock",
  component: CodeSnippet,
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
          "Code or structured output: in agent prose, in a step body, in the file viewer. An `input` outline with a faint fill, `radius-lg` alone and `radius-md` inside a card; code in Geist Mono 11px on a 17px line. Syntax colour is limited to two, `code-keyword` and `code-string`, with comments in `muted-foreground`. `CodeSnippet` is the whole thing from a string; the `CodeBlock` parts under it are shadcn/ui's, for Terminal, StackTrace and anything else that frames code.",
      },
    },
  },
} satisfies Meta<typeof CodeSnippet>;

export default meta;
type Story = StoryObj<typeof meta>;

const emptyCart = `import { Illustration } from "../wishlist/Illustration";

// Shown by CartPage and MiniCart when there are no items.
export function EmptyCart() {
  return (
    <section className="empty-cart">
      <Illustration name="basket" />
    </section>
  );
}
`;

const manifest = `{
  "name": "storefront",
  "scripts": { "test": "vitest run" }
}`;

const long = Array.from(
  { length: 86 },
  (_, index) => `export const step${index + 1} = ${index + 1};`,
).join("\n");

// The language loads the first time it is used; a token taking its colour says it has.
const highlighted = async (canvasElement: HTMLElement, kind = "keyword") => {
  await waitFor(() =>
    expect(canvasElement.querySelector(`[data-token="${kind}"]`)).toBeInTheDocument(),
  );
};

/** A path gives it a header: the path, the wrap toggle and copy. Line 4 is marked. */
export const WithHeader: Story = {
  args: {
    code: emptyCart,
    language: "tsx",
    path: "src/cart/EmptyCart.tsx",
    lineNumbers: true,
    marked: [4],
  },
  play: async ({ canvasElement }) => {
    await highlighted(canvasElement);
    const region = within(canvasElement).getByRole("region", { name: "src/cart/EmptyCart.tsx" });
    await expect(region).toHaveAttribute("tabindex", "0");
    await expect(region).toHaveTextContent("export function EmptyCart()");
  },
};

/** In a step, with no header. Copy shows on hover or focus. */
export const Plain: Story = {
  args: { code: manifest, language: "json", label: "package.json" },
  play: async ({ canvasElement }) => {
    await highlighted(canvasElement, "string");
  },
};

/** Tab reaches the copy button, which then shows, and on to the code so it can be scrolled. */
export const Focus: Story = {
  args: { code: manifest, language: "json", label: "package.json" },
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button", { name: "Copy code" })).toHaveFocus();
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("region", { name: "package.json" })).toHaveFocus();
  },
};

/** Copy shows a check and says "Copied" for two seconds. */
export const Copied: Story = {
  args: { code: emptyCart, language: "tsx", path: "src/cart/EmptyCart.tsx" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const write = spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    await userEvent.click(canvas.getByRole("button", { name: "Copy code" }));
    await expect(await canvas.findByRole("button", { name: "Copied" })).toBeVisible();
    await expect(write).toHaveBeenCalledWith(emptyCart);
    await expect(canvasElement.querySelector("[aria-live]")).toHaveTextContent("Copied");
  },
};

const wide = `export const message = "A long line does not wrap by itself: the block scrolls sideways until the reader asks for it to wrap.";\n`;

/** A long line scrolls sideways. */
export const LongLine: Story = {
  args: { code: wide, language: "ts", path: "src/cart/messages.ts" },
};

/** The wrap toggle in the header wraps long lines in place. */
export const Wrapped: Story = {
  args: { code: wide, language: "ts", path: "src/cart/messages.ts" },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole("button", { name: "Wrap lines" });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  },
};

/** Past 24 lines it is cut, with a row that shows the rest. */
export const Collapsed: Story = {
  args: { code: long, language: "ts", path: "src/steps.ts", lineNumbers: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Show all 86 lines" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(canvasElement.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(24);
  },
};

/** The row opens it, and closes it again. */
export const ShowAll: Story = {
  args: { code: long, language: "ts", path: "src/steps.ts", lineNumbers: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Show all 86 lines" }));
    await expect(canvas.getByRole("button", { name: "Show fewer lines" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(canvasElement.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(86);
  },
};

/** A language that is not listed is drawn plain. */
export const UnknownLanguage: Story = {
  args: {
    code: "FROM node:22\nRUN corepack enable\n",
    language: "dockerfile",
    label: "Dockerfile",
  },
};

/** Inside a card it takes the smaller corner. */
export const InACard: Story = {
  args: { code: manifest, language: "json", label: "package.json" },
  render: (args) => (
    <Card>
      <CardContent>
        <CodeSnippet {...args} />
      </CardContent>
    </Card>
  ),
};

/** The parts alone: a frame and plain text, for output that needs no lines. */
export const Parts: Story = {
  args: { code: "" },
  render: () => (
    <CodeBlock>
      <CodeBlockContent label="Tool result">{'{ "issues": 3, "unresolved": 1 }'}</CodeBlockContent>
    </CodeBlock>
  ),
};
