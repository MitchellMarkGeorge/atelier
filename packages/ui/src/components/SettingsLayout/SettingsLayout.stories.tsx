import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import {
  Account,
  Agent,
  Appearance,
  Desktop,
  Integrations,
  Notifications,
  Tool,
  Trust,
} from "../Icon/icons.ts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { Switch } from "../Switch/index.ts";
import {
  SettingsGroup,
  SettingsLayout,
  SettingsPage,
  SettingsRow,
  type SettingsSection,
} from "./SettingsLayout.tsx";

const sections: SettingsSection[] = [
  { id: "account", label: "Account", icon: Account, group: "You" },
  { id: "appearance", label: "Appearance", icon: Appearance, group: "You" },
  { id: "notifications", label: "Notifications", icon: Notifications, group: "You" },
  { id: "agent", label: "Agent and account", icon: Agent, group: "This Mac" },
  { id: "runners", label: "Runners", icon: Desktop, group: "This Mac" },
  { id: "trust", label: "Trust defaults", icon: Trust, group: "This Mac" },
  { id: "mcp", label: "MCP servers", icon: Tool, group: "This Mac" },
  { id: "integrations", label: "Integrations", icon: Integrations, group: "This Mac" },
];

const roles = { draft: "A draft", ready: "Ready for review" };
function Role() {
  return (
    <Select items={roles} defaultValue="draft">
      <SelectTrigger style={{ width: 170 }}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(roles).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const trust = (
  <SettingsPage
    title="Trust defaults"
    description="What other people’s agents may do in your sessions, and what always waits for you."
  >
    <SettingsGroup>
      <SettingsRow label="A pushed branch starts as" description="On the first push of a session.">
        <Role />
      </SettingsRow>
      <SettingsRow
        label="Risky actions always wait for me"
        description="Pushes, deletes outside the worktree, network installs."
      >
        <Switch defaultChecked />
      </SettingsRow>
      <SettingsRow
        label="Pause the agent when I am away"
        description="After 10 minutes without you in the session."
      >
        <Switch />
      </SettingsRow>
    </SettingsGroup>
  </SettingsPage>
);

const meta = {
  title: "Settings/SettingsLayout",
  component: SettingsLayout,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The frame for everything configured outside a session. The sections are a list on the window, in two groups: what is yours, and what is this computer’s; the page is one pane with its name in the strip, a sentence saying what it controls, then cards of rows: a label and description on the left and exactly one control on the right. There is no Save button: a change applies at once. Esc goes back to the app.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ height: 560 }}>
        <Story />
      </div>
    ),
  ],
  args: { sections, section: "trust", onSectionChange: fn(), onClose: fn(), children: trust },
} satisfies Meta<typeof SettingsLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Saved: the default. Changes apply at once. */
export const Saved: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole("navigation", { name: "Settings" });
    await expect(within(nav).getByRole("button", { name: "Trust defaults" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Trust defaults");
    // the row's label names its control, and its description describes it
    const away = canvas.getByRole("switch", { name: "Pause the agent when I am away" });
    await expect(away).toHaveAccessibleDescription("After 10 minutes without you in the session.");
    await userEvent.click(canvas.getByText("Pause the agent when I am away"));
    await expect(away).toBeChecked();
    await userEvent.click(within(nav).getByRole("button", { name: "Runners" }));
    await expect(args.onSectionChange).toHaveBeenCalledWith("runners");
    // Esc closes a menu first, and then goes back
    await userEvent.click(canvas.getByRole("combobox", { name: "A pushed branch starts as" }));
    await within(document.body).findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await expect(args.onClose).not.toHaveBeenCalled();
    away.focus();
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
};

const page = (rows: ReactNode) => (
  <SettingsPage title="Trust defaults">
    <SettingsGroup>{rows}</SettingsGroup>
  </SettingsPage>
);

/** Saving: the row is busy until the change is made. */
export const Saving: Story = {
  args: {
    children: page(
      <SettingsRow label="Pause the agent when I am away" description="After 10 minutes." saving>
        <Switch defaultChecked />
      </SettingsRow>,
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
      "Saving Pause the agent when I am away",
    );
  },
};

/** Failed: the control is back where it was, and the row says why. */
export const Failed: Story = {
  args: {
    children: page(
      <SettingsRow
        label="Pause the agent when I am away"
        description="After 10 minutes."
        error="Not saved. Sam’s MacBook is offline."
      >
        <Switch />
      </SettingsRow>,
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent("Not saved");
  },
};

/** Managed by the organization: the control is disabled, and the description says who decides. */
export const Managed: Story = {
  args: {
    children: page(
      <SettingsRow
        label="Risky actions always wait for me"
        managed="Acme keeps this on for everyone."
      >
        <Switch defaultChecked />
      </SettingsRow>,
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("switch")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
};

/** Groups with headings, and rows whose control is a button. */
export const FoldersInGeneral: Story = {
  args: {
    children: (
      <SettingsPage title="General">
        <SettingsGroup heading="Folders">
          <SettingsRow label="Session folders" description="~/atelier/sessions · 4.2 GB" button>
            <Button variant="outline" size="sm" aria-label="Move… the session folders">
              Move…
            </Button>
          </SettingsRow>
          <SettingsRow label="Settings file" description="~/atelier/settings.json" button>
            <Button variant="outline" size="sm" aria-label="Open the settings file">
              Open
            </Button>
          </SettingsRow>
          <SettingsRow
            label="Atelier’s own data"
            description="~/atelier/data · Agents cannot open it"
            button
          />
        </SettingsGroup>
        <SettingsGroup heading="Window">
          <SettingsRow label="Use the desktop’s title bar" description="Atelier draws its own.">
            <Switch />
          </SettingsRow>
        </SettingsGroup>
      </SettingsPage>
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("region", { name: "Folders" })).toBeVisible();
  },
};

const goBack = fn();

/** A page inside another shows the way back in the strip. */
export const PageInsideAnother: Story = {
  args: {
    section: "account",
    children: (
      <SettingsPage title="Payments" parent={{ label: "Teams", onPress: goBack }}>
        <SettingsGroup heading="People">
          <SettingsRow label="Anyone at Acme can join">
            <Switch />
          </SettingsRow>
        </SettingsGroup>
      </SettingsPage>
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Teams" }));
    await expect(goBack).toHaveBeenCalled();
  },
};

function Navigating() {
  const [section, setSection] = useState("appearance");
  const label = sections.find((item) => item.id === section)?.label ?? "";
  return (
    <SettingsLayout
      sections={sections}
      section={section}
      onSectionChange={setSection}
      // an app's router does the same: it takes the click and changes the address itself
      renderSection={(item) => (
        <a href={`#${item.id}`} onClick={(event) => event.preventDefault()} />
      )}
    >
      <SettingsPage title={label}>
        <SettingsGroup>
          <SettingsRow label={`Something in ${label}`}>
            <Switch />
          </SettingsRow>
        </SettingsGroup>
      </SettingsPage>
    </SettingsLayout>
  );
}

/** Sections as links, since the address names the section. */
export const SectionsAsLinks: Story = {
  render: () => <Navigating />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("link", { name: "Notifications" }));
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Notifications");
  },
};

/** Narrow, or zoomed to 200%: the list goes over the page, and nothing scrolls sideways. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 420, height: "100%" }}>
        <Story />
      </div>
    ),
  ],
};
