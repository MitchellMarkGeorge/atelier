import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Field, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import { Branch, Repository, TrustAsk, TrustEdit, TrustRun } from "../Icon/icons.ts";
import { Column, Row } from "../../storybook/layout.tsx";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./Select.tsx";

const meta = {
  title: "Forms/Select",
  component: Select,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Chooses one option from a list of five or more, or wherever a segmented control would not fit. The trigger looks like an input with a pair of chevrons; the list is a popover, and the chosen option shows a check on the right. It opens on click, Enter, Space or Arrow Down, typing jumps to an option, and Esc closes it and returns focus. Lists over twelve items use a Command instead.",
      },
    },
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

const TRUST = [
  { value: "ask", label: "Ask" },
  { value: "edit", label: "Edit" },
  { value: "run", label: "Run" },
];

function TrustField({ open, disabled }: { open?: boolean; disabled?: boolean }) {
  return (
    <Column width="field">
      <Field {...(disabled ? { disabled } : {})}>
        <FieldLabel>Trust for new people</FieldLabel>
        <Select items={TRUST} defaultValue="edit" {...(open ? { defaultOpen: true } : {})}>
          <SelectTrigger>
            <Icon icon={TrustEdit} />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ask" description="Every action waits for the owner">
              <Icon icon={TrustAsk} />
              Ask
            </SelectItem>
            <SelectItem value="edit" description="File edits run">
              <Icon icon={TrustEdit} />
              Edit
            </SelectItem>
            <SelectItem value="run" description="Edits and commands run">
              <Icon icon={TrustRun} />
              Run
            </SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </Column>
  );
}

/** A field: an input's outline, under a label. */
export const Closed: Story = { render: () => <TrustField /> };

/** Options may have an icon and a one-line description. The chosen one has a check. */
export const Open: Story = {
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 200 }}>
        <Story />
      </div>
    ),
  ],
  render: () => <TrustField open />,
  play: async () => {
    await waitFor(() => expect(within(document.body).getByRole("listbox")).toBeVisible());
    await expect(within(document.body).getByRole("option", { name: /^Edit/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  },
};

/** Arrow Down opens it, arrows move, Enter chooses, and focus returns to the trigger. */
export const Keyboard: Story = {
  decorators: Open.decorators ?? [],
  render: () => <TrustField />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("combobox");
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(within(document.body).getByRole("listbox")).toBeVisible());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(trigger).toHaveTextContent("Run"));
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const Placeholder: Story = {
  render: () => (
    <Column width="field">
      <Field>
        <FieldLabel>Default agent</FieldLabel>
        <Select items={[{ value: "claude", label: "Claude" }]}>
          <SelectTrigger>
            <SelectValue placeholder="Choose an agent" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="claude">Claude</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </Column>
  ),
};

export const Disabled: Story = { render: () => <TrustField disabled /> };

const BRANCHES = ["main", "feat/empty-cart", "fix/checkout-retry"].map((name) => ({
  value: name,
  label: name,
}));

/** Borderless and 28px, for a toolbar: the repository and branch pickers on Home. */
export const InlinePicker: Story = {
  render: () => (
    <Row>
      <Select items={[{ value: "storefront", label: "acme/storefront" }]} defaultValue="storefront">
        <SelectTrigger variant="inline" aria-label="Repository">
          <Icon icon={Repository} />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="storefront">acme/storefront</SelectItem>
        </SelectContent>
      </Select>
      <Select items={BRANCHES} defaultValue="main">
        <SelectTrigger variant="inline" aria-label="Branch">
          <Icon icon={Branch} />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Start from</SelectLabel>
            <SelectItem value="main">main</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Your branches</SelectLabel>
            <SelectItem value="feat/empty-cart">feat/empty-cart</SelectItem>
            <SelectItem value="fix/checkout-retry">fix/checkout-retry</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </Row>
  ),
};

/** Groups have a label, and a hairline between them. */
export const Grouped: Story = {
  decorators: Open.decorators ?? [],
  render: () => (
    <Row>
      <Select items={BRANCHES} defaultValue="main" defaultOpen>
        <SelectTrigger variant="inline" aria-label="Branch">
          <Icon icon={Branch} />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Start from</SelectLabel>
            <SelectItem value="main">main</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Your branches</SelectLabel>
            <SelectItem value="feat/empty-cart">feat/empty-cart</SelectItem>
            <SelectItem value="fix/checkout-retry">fix/checkout-retry</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </Row>
  ),
};
