import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { IconButton } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Hide, Search } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Column } from "../../storybook/layout.tsx";
import { Field, Input, InputGroup } from "./Input.tsx";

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
          "A single line of text: names, emails, search, keys. A `Field` puts a visible label above it and a hint below, which an error replaces. The outline alone is too faint to identify a field, so the label and the `card` fill do. An `InputGroup` adds an icon or text before, and icon buttons after, inside the same outline.",
      },
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The placeholder is in `muted-foreground`. */
export const Empty: Story = {
  render: () => (
    <Field label="Invite by email" hint="They join with Edit trust unless you change it.">
      <Input type="email" placeholder="name@company.com" />
    </Field>
  ),
};

export const Filled: Story = {
  render: () => (
    <Field label="Session name">
      <Input defaultValue="Empty cart state" />
    </Field>
  ),
};

/** The outline turns to `ring`. */
export const Focus: Story = {
  render: () => (
    <Field label="Invite by email">
      <Input type="email" defaultValue="maya@acme.example" />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByLabelText("Invite by email")).toHaveFocus();
  },
};

/** A `destructive` outline, and a message that says how to fix it in place of the hint. */
export const Invalid: Story = {
  render: () => (
    <Field
      label="Invite by email"
      hint="They join with Edit trust unless you change it."
      error="Add the part after the @, like acme.example."
    >
      <Input type="email" defaultValue="maya@acme" />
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
    <Field label="Session name" disabled>
      <Input defaultValue="Empty cart state" />
    </Field>
  ),
};

/** It can be focused and copied, and its fill says it will not take typing. */
export const ReadOnly: Story = {
  render: () => (
    <Field label="Branch" hint="Set when the session started.">
      <Input readOnly defaultValue="feat/empty-cart" />
    </Field>
  ),
};

/** A search field shows its shortcut. */
export const SearchField: Story = {
  render: () => (
    <Field label="Search sessions">
      <InputGroup leading={<Icon icon={Search} />} trailing={<Kbd>⌘K</Kbd>}>
        <Input type="search" placeholder="Title, branch or person" />
      </InputGroup>
    </Field>
  ),
};

/**
 * A key is always masked, with its last four characters shown. The button that reveals it
 * works only for the key's owner.
 */
export const ApiKey: Story = {
  render: () => (
    <Field label="API key" hint="Kept in this computer's keychain.">
      <InputGroup trailing={<IconButton size="sm" icon={Hide} label="Show key" />}>
        <Input readOnly defaultValue="••••••••••••4f2a" />
      </InputGroup>
    </Field>
  ),
};
