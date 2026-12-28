import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { IntegrationChip } from "../IntegrationChip/index.ts";
import { ContextStrip } from "./ContextStrip.tsx";

const chips = (
  <>
    <IntegrationChip service="linear" identifier="SHOP-482" label="Empty cart state" />
    <IntegrationChip service="figma" label="Cart / Empty" />
  </>
);
const brief =
  "When the cart has no items, show the basket illustration, “Your cart is empty” and one action back to the shop. Same on the cart page and in the mini-cart.";

const meta = {
  title: "Context/ContextStrip",
  component: ContextStrip,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 680 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The linked ticket, designs and brief, at the top of the thread, so everyone can see what the agent was told. It is a strip and not a pane because context is read at the start and referred to now and then. It opens to the brief, which can be edited, and says when the brief changed after the agent read it.",
      },
    },
  },
  args: { children: chips, brief, edited: "Edited by Noor · 09:58", onAddContext: fn() },
} satisfies Meta<typeof ContextStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Folded: a row at the top of the thread. */
export const Folded: Story = {
  play: async ({ canvasElement }) => {
    const strip = within(canvasElement).getByRole("region", { name: "Context" });
    const button = within(strip).getByRole("button", { name: "Brief" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    await expect(within(strip).getByText(/basket illustration/)).toBeVisible();
    await userEvent.click(button);
  },
};

function Editing() {
  const [text, setText] = useState(brief);
  return (
    <ContextStrip
      brief={text}
      edited="Edited by Noor · 09:58"
      onBriefChange={setText}
      defaultOpen
      {...(text === brief ? {} : { onTellAgent: () => {} })}
    >
      {chips}
    </ContextStrip>
  );
}

/** Open: the brief can be edited, and then Claude can be told. */
export const Open: Story = {
  render: () => <Editing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Brief" }), " No animation.");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(canvas.getByText(/No animation\.$/)).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Tell Claude" })).toBeVisible();
  },
};

/** The brief changed since the agent last read it. */
export const BriefChanged: Story = {
  args: { onTellAgent: fn() },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "changed since Claude read it" }),
    ).toBeVisible();
  },
};

/** With nothing linked and no brief, there is no strip. */
export const Nothing: Story = {
  render: () => <ContextStrip />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("region")).toBeNull();
  },
};
