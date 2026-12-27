import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Field, FieldContent, FieldDescription, FieldLabel } from "../Field/index.ts";
import { Switch } from "./Switch.tsx";
import styles from "./Switch.stories.module.css";

const meta = {
  title: "Forms/Switch",
  component: Switch,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className={styles.rows}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "A setting that takes effect at once, with no Save button. Click, Space or Enter toggles it. The label is on the left and the switch on the right of a settings row. Never use a switch for something that needs confirming or costs money to turn on: that is a button and a dialog. If the change fails, the switch returns and the row says why.",
      },
    },
  },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Off: Story = {
  render: () => (
    <Field orientation="horizontal" className={styles.row}>
      <FieldContent>
        <FieldLabel>Notify me in Slack when a session needs me</FieldLabel>
      </FieldContent>
      <Switch />
    </Field>
  ),
};

export const On: Story = {
  render: () => (
    <Field orientation="horizontal" className={styles.row}>
      <FieldContent>
        <FieldLabel>Pause the agent when I leave</FieldLabel>
        <FieldDescription>Others can still read the session.</FieldDescription>
      </FieldContent>
      <Switch defaultChecked />
    </Field>
  ),
};

/** Space toggles it, and the thumb moves. */
export const Focus: Story = {
  ...On,
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole("switch", {
      name: "Pause the agent when I leave",
    });
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(toggle).not.toBeChecked();
    await userEvent.keyboard(" ");
    await expect(toggle).toBeChecked();
  },
};

export const Disabled: Story = {
  render: () => (
    <Field orientation="horizontal" disabled className={styles.row}>
      <FieldContent>
        <FieldLabel>Let teammates queue prompts</FieldLabel>
        <FieldDescription>Only the owner can change this.</FieldDescription>
      </FieldContent>
      <Switch />
    </Field>
  ),
};

/** Rows of settings, with a hairline between them. */
export const SettingsRows: Story = {
  render: () => (
    <>
      <Field orientation="horizontal" className={styles.row}>
        <FieldContent>
          <FieldLabel>Pause the agent when I leave</FieldLabel>
          <FieldDescription>Others can still read the session.</FieldDescription>
        </FieldContent>
        <Switch defaultChecked />
      </Field>
      <Field orientation="horizontal" className={styles.row}>
        <FieldContent>
          <FieldLabel>Let teammates queue prompts</FieldLabel>
          <FieldDescription>Their prompts run with your key.</FieldDescription>
        </FieldContent>
        <Switch defaultChecked />
      </Field>
      <Field orientation="horizontal" className={styles.row}>
        <FieldContent>
          <FieldLabel>Notify me in Slack when a session needs me</FieldLabel>
        </FieldContent>
        <Switch />
      </Field>
    </>
  ),
};
