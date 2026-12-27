import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Field, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import { Hide, Search } from "../Icon/icons.ts";
import { Kbd } from "../Kbd/index.ts";
import { Column } from "../../storybook/layout.tsx";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "./InputGroup.tsx";

const meta = {
  title: "Forms/InputGroup",
  component: InputGroup,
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
          "An input with a leading icon or text and trailing buttons inside the same outline. The group draws the outline and shows the input's states: focus, invalid, disabled and read-only.",
      },
    },
  },
} satisfies Meta<typeof InputGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A search field shows its shortcut. */
export const SearchField: Story = {
  render: () => (
    <Field>
      <FieldLabel>Search sessions</FieldLabel>
      <InputGroup>
        <InputGroupAddon>
          <Icon icon={Search} />
        </InputGroupAddon>
        <InputGroupInput type="search" placeholder="Title, branch or person" />
        <InputGroupAddon align="inline-end">
          <Kbd>⌘K</Kbd>
        </InputGroupAddon>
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
    <Field>
      <FieldLabel>API key</FieldLabel>
      <InputGroup>
        <InputGroupInput readOnly defaultValue="••••••••••••4f2a" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton aria-label="Show key">
            <Icon icon={Hide} />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <FieldDescription>Kept in this computer's keychain.</FieldDescription>
    </Field>
  ),
};

/** Text before the value, in the secondary colour. */
export const LeadingText: Story = {
  render: () => (
    <Field>
      <FieldLabel>Server address</FieldLabel>
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>https://</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput defaultValue="mcp.acme.example" />
      </InputGroup>
    </Field>
  ),
};

/** The group's outline turns to `ring` when its input has focus. */
export const Focus: Story = {
  ...SearchField,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByLabelText("Search sessions")).toHaveFocus();
  },
};

export const Invalid: Story = {
  render: () => (
    <Field invalid>
      <FieldLabel>Server address</FieldLabel>
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>https://</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput defaultValue="mcp acme" />
      </InputGroup>
      <FieldError>An address has no spaces, like mcp.acme.example.</FieldError>
    </Field>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Field disabled>
      <FieldLabel>Search sessions</FieldLabel>
      <InputGroup>
        <InputGroupAddon>
          <Icon icon={Search} />
        </InputGroupAddon>
        <InputGroupInput type="search" placeholder="Title, branch or person" />
      </InputGroup>
    </Field>
  ),
};
