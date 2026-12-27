import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldItem,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "../Field/index.ts";
import { Column } from "../../storybook/layout.tsx";
import { RadioGroup, RadioGroupItem } from "./RadioGroup.tsx";

const meta = {
  title: "Forms/RadioGroup",
  component: RadioGroup,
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
          "Chooses exactly one of a few options that each need a sentence of explanation: who can open a session, where a rollback restores to. Arrow keys move and select, and Tab leaves the group. A disabled option says why in its description. If the options are single words, use a ToggleGroup.",
      },
    },
  },
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WhoCanOpenThisSession: Story = {
  render: () => (
    <Field>
      <FieldSet render={<RadioGroup defaultValue="invited" />}>
        <FieldLegend>Who can open this session</FieldLegend>
        <FieldItem>
          <RadioGroupItem value="invited" />
          <FieldContent>
            <FieldLabel>Only people invited</FieldLabel>
            <FieldDescription>Sam, Maya and Noor</FieldDescription>
          </FieldContent>
        </FieldItem>
        <FieldItem>
          <RadioGroupItem value="team" />
          <FieldContent>
            <FieldLabel>Team · Storefront</FieldLabel>
            <FieldDescription>6 people can find and join it</FieldDescription>
          </FieldContent>
        </FieldItem>
        <FieldItem>
          <RadioGroupItem value="link" />
          <FieldContent>
            <FieldLabel>Anyone at Acme with the link</FieldLabel>
            <FieldDescription>They join as viewers</FieldDescription>
          </FieldContent>
        </FieldItem>
      </FieldSet>
    </Field>
  ),
};

/** Nothing chosen yet. */
export const Unselected: Story = {
  render: () => (
    <Field>
      <FieldSet render={<RadioGroup />}>
        <FieldLegend>Default agent</FieldLegend>
        <FieldItem>
          <RadioGroupItem value="claude" />
          <FieldContent>
            <FieldLabel>Claude</FieldLabel>
          </FieldContent>
        </FieldItem>
        <FieldItem>
          <RadioGroupItem value="ask" />
          <FieldContent>
            <FieldLabel>Ask each time</FieldLabel>
          </FieldContent>
        </FieldItem>
      </FieldSet>
    </Field>
  ),
};

/** Arrow keys move and select. */
export const Focus: Story = {
  ...WhoCanOpenThisSession,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("radio", { name: "Only people invited" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    const team = canvas.getByRole("radio", { name: "Team · Storefront" });
    await expect(team).toHaveFocus();
    await expect(team).toBeChecked();
    await expect(team).toHaveAccessibleDescription("6 people can find and join it");
  },
};

/** A disabled option says why. */
export const DisabledOption: Story = {
  render: () => (
    <Field>
      <FieldSet render={<RadioGroup defaultValue="invited" />}>
        <FieldLegend>Who can open this session</FieldLegend>
        <FieldItem>
          <RadioGroupItem value="invited" />
          <FieldContent>
            <FieldLabel>Only people invited</FieldLabel>
            <FieldDescription>Sam, Maya and Noor</FieldDescription>
          </FieldContent>
        </FieldItem>
        <FieldItem disabled>
          <RadioGroupItem value="link" />
          <FieldContent>
            <FieldLabel>Anyone at Acme with the link</FieldLabel>
            <FieldDescription>Your organization turned this off</FieldDescription>
          </FieldContent>
        </FieldItem>
      </FieldSet>
    </Field>
  ),
};
