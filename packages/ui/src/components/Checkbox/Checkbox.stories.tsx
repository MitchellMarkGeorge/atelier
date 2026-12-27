import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Column } from "../../storybook/layout.tsx";
import { Checkbox } from "./Checkbox.tsx";

const meta = {
  title: "Forms/Checkbox",
  component: Checkbox,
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
          "Turns independent options on or off, or selects several items from a list: the options of a rollback, the files of a commit, notification settings. A 14px box; checked fills and shows a check, mixed shows a dash. The label is to its right, names it and can be pressed. For a setting that applies at once, use a Switch.",
      },
    },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  render: () => (
    <Field orientation="horizontal">
      <Checkbox />
      <FieldContent>
        <FieldLabel>Also reset the preview database</FieldLabel>
      </FieldContent>
    </Field>
  ),
};

export const Checked: Story = {
  render: () => (
    <Field orientation="horizontal">
      <Checkbox defaultChecked />
      <FieldContent>
        <FieldLabel>Delete files created since the checkpoint</FieldLabel>
      </FieldContent>
    </Field>
  ),
};

/** A parent whose children are partly chosen. */
export const Mixed: Story = {
  render: () => (
    <Field orientation="horizontal">
      <Checkbox indeterminate />
      <FieldContent>
        <FieldLabel>3 changed files</FieldLabel>
      </FieldContent>
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("checkbox")).toHaveAttribute(
      "aria-checked",
      "mixed",
    );
  },
};

export const Focus: Story = {
  ...Unchecked,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("checkbox")).toHaveFocus();
  },
};

export const Disabled: Story = {
  render: () => (
    <Field orientation="horizontal" disabled>
      <Checkbox defaultChecked />
      <FieldContent>
        <FieldLabel>Delete files created since the checkpoint</FieldLabel>
      </FieldContent>
    </Field>
  ),
};

export const Invalid: Story = {
  render: () => (
    <Field orientation="horizontal" invalid>
      <Checkbox />
      <FieldContent>
        <FieldLabel>I have saved what I need from these files</FieldLabel>
        <FieldError>Tick this to roll back: the files cannot be brought back.</FieldError>
      </FieldContent>
    </Field>
  ),
};

/** A description sits under the label. Pressing the label ticks the box. */
export const WithADescription: Story = {
  render: () => (
    <Field orientation="horizontal">
      <Checkbox />
      <FieldContent>
        <FieldLabel>Also reset the preview database</FieldLabel>
        <FieldDescription>Runs the seed script on your machine</FieldDescription>
      </FieldContent>
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Also reset the preview database"));
    await expect(canvas.getByRole("checkbox")).toBeChecked();
  },
};
