import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Field, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Column } from "../../storybook/layout.tsx";
import { Textarea, TextareaCount } from "./Textarea.tsx";

const meta = {
  title: "Forms/Textarea",
  component: Textarea,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="field">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Several lines of plain text: the brief, a comment, a rollback note. It has an input's outline, fill and label, starts at three lines and grows with what is written up to eight, then scrolls. Enter adds a line. A character count appears only when there is a limit. The prompt box is the PromptComposer, not this.",
      },
    },
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => (
    <Field>
      <FieldLabel>Brief</FieldLabel>
      <Textarea placeholder="What should this session achieve? Paste a ticket, a link or a few lines." />
      <FieldDescription>Everyone in the session sees the brief.</FieldDescription>
    </Field>
  ),
};

export const Filled: Story = {
  render: () => (
    <Field>
      <FieldLabel>Comment</FieldLabel>
      <Textarea defaultValue="The button should be the secondary style here, and say “Browse the shop”." />
    </Field>
  ),
};

export const Focus: Story = {
  ...Filled,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByLabelText("Comment")).toHaveFocus();
  },
};

export const Invalid: Story = {
  render: () => (
    <Field invalid>
      <FieldLabel>Rollback note</FieldLabel>
      <Textarea defaultValue="" />
      <FieldError>Say why you are rolling back, so the others know.</FieldError>
    </Field>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Field disabled>
      <FieldLabel>Brief</FieldLabel>
      <Textarea defaultValue="Add an empty state to the cart page." />
    </Field>
  ),
};

/** With a limit, the count shows under the box. */
export const WithALimit: Story = {
  render: () => (
    <Field>
      <FieldLabel>Rollback note</FieldLabel>
      <Textarea defaultValue="Wrong illustration; starting again from the brief." maxLength={280} />
      <TextareaCount count={50} limit={280} />
    </Field>
  ),
};

/** Past nine tenths of the limit the count is read out once: "12 characters left." */
export const NearTheLimit: Story = {
  render: () => (
    <Field>
      <FieldLabel>Rollback note</FieldLabel>
      <Textarea
        defaultValue="The empty state used the wrong illustration and the wrong button style, and the copy did not match the brief. Starting again from the checkpoint before the cart page was touched, so the mini-cart keeps working while this is redone with the right assets from the design."
        maxLength={280}
      />
      <TextareaCount count={268} limit={280} />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
      "12 characters left.",
    );
  },
};

/** Past eight lines it scrolls inside its own box. */
export const Long: Story = {
  render: () => (
    <Field>
      <FieldLabel>Brief</FieldLabel>
      <Textarea
        defaultValue={[
          "Add an empty state to the cart page.",
          "",
          "It needs:",
          "- the basket illustration",
          "- a heading",
          "- one line of text",
          "- a button back to the shop",
          "",
          "The mini-cart should share it.",
          "Keep the checkout button hidden while the cart is empty.",
        ].join("\n")}
      />
    </Field>
  ),
};
