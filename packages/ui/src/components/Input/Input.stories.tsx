import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Field, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Column } from "../../storybook/layout.tsx";
import { Input } from "./Input.tsx";

const meta = {
  title: "Forms/Input",
  component: Input,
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
          "A single line of text: names, emails, search, keys. A `Field` puts a visible label above it and a description below, which an error replaces. The outline alone is too faint to identify a field, so the label and the `card` fill do. An `InputGroup` adds an icon or text before, and buttons after, inside the same outline.",
      },
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The placeholder is in `muted-foreground`. */
export const Empty: Story = {
  render: () => (
    <Field>
      <FieldLabel>Invite by email</FieldLabel>
      <Input type="email" placeholder="name@company.com" />
      <FieldDescription>They join with Edit trust unless you change it.</FieldDescription>
    </Field>
  ),
};

export const Filled: Story = {
  render: () => (
    <Field>
      <FieldLabel>Session name</FieldLabel>
      <Input defaultValue="Empty cart state" />
    </Field>
  ),
};

/** The outline turns to `ring`. */
export const Focus: Story = {
  render: () => (
    <Field>
      <FieldLabel>Invite by email</FieldLabel>
      <Input type="email" defaultValue="maya@acme.example" />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByLabelText("Invite by email")).toHaveFocus();
  },
};

/** A `destructive` outline, and a message that says how to fix it in place of the description. */
export const Invalid: Story = {
  render: () => (
    <Field invalid>
      <FieldLabel>Invite by email</FieldLabel>
      <Input type="email" defaultValue="maya@acme" />
      <FieldError>Add the part after the @, like acme.example.</FieldError>
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText("Invite by email");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription("Add the part after the @, like acme.example.");
    await expect(canvas.getByRole("alert")).toBeVisible();
  },
};

export const Disabled: Story = {
  render: () => (
    <Field disabled>
      <FieldLabel>Session name</FieldLabel>
      <Input defaultValue="Empty cart state" />
    </Field>
  ),
};

/** It can be focused and copied, and its fill says it will not take typing. */
export const ReadOnly: Story = {
  render: () => (
    <Field>
      <FieldLabel>Branch</FieldLabel>
      <Input readOnly defaultValue="feat/empty-cart" />
      <FieldDescription>Set when the session started.</FieldDescription>
    </Field>
  ),
};
