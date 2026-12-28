import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Stage } from "../../storybook/layout.tsx";
import { IconButton } from "../Button/index.ts";
import { Share } from "../Icon/icons.ts";
import {
  ShareDialog,
  ShareFirstTime,
  SharePanel,
  SharePopover,
  type SharePanelProps,
  type SharePerson,
} from "./SharePanel.tsx";

const sam: SharePerson = { id: "sam", name: "Sam Okafor", presence: 1, owner: true, you: true };
const maya: SharePerson = { id: "maya", name: "Maya Lindqvist", presence: 2 };
const noor: SharePerson = {
  id: "noor",
  name: "Noor Haddad",
  presence: 3,
  pending: "Invited at 10:02",
};

const base: SharePanelProps = {
  people: [sam],
  suggestions: [
    { id: "maya", name: "Maya Lindqvist", context: "Storefront" },
    { id: "jonas", name: "Jonas Weber", context: "Payments" },
  ],
  access: "invited",
  team: { name: "Storefront", people: 8 },
  organization: "Acme",
  link: "https://atelier.example/s/8f2k-empty-cart",
  linkOn: false,
  ownAgents: true,
  onInvite: fn(),
  onRemove: fn(),
  onAccessChange: fn(),
  onLinkChange: fn(),
  onOwnAgentsChange: fn(),
  checkEmail: (email) =>
    email.endsWith("@acme.example") ? undefined : "Only people at Acme can join for now.",
};

const meta = {
  title: "People/SharePanel",
  component: SharePanel,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ minHeight: 640 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Opens a private session to other people. Invite by name, see who is in it, choose who can find it, turn on the link, and say whether people can bring their own agents. Every change applies at once; one that takes access away asks first and names who loses it. Everyone invited gets in at once, whether or not the owner is online. There is nothing to set for each person: everyone can read, write, suggest and ask their own agent, and only the owner directs theirs.",
      },
    },
  },
  args: base,
  render: (args) => (
    <ShareDialog open session="Empty cart state">
      <SharePanel {...args} />
    </ShareDialog>
  ),
} satisfies Meta<typeof SharePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = () => within(document.body);
const seen = (find: () => HTMLElement) => waitFor(() => expect(find()).toBeVisible());

/** Private: only people invited, and the link is off. Inviting by name lets them in at once. */
export const Private: Story = {
  play: async ({ args }) => {
    const dialog = await page().findByRole("dialog", { name: "Share “Empty cart state”" });
    const field = within(dialog).getByRole("combobox", { name: "Add people by name" });
    await waitFor(() => expect(field).toHaveFocus());
    await expect(within(dialog).getByRole("radio", { name: /Only people invited/ })).toBeChecked();
    await userEvent.type(field, "jon");
    await seen(() => page().getByRole("option", { name: /Jonas Weber/ }));
    await userEvent.keyboard("{Enter}");
    await expect(args.onInvite).toHaveBeenCalledWith({ id: "jonas" });
    // letting more people find it does not ask
    await userEvent.click(within(dialog).getByRole("radio", { name: /Team Storefront/ }));
    await expect(args.onAccessChange).toHaveBeenCalledWith("team");
  },
};

/** A team can find it, the link is on, and someone has been invited and has not opened it. */
export const TeamAndLink: Story = {
  args: {
    people: [sam, maya, noor],
    access: "team",
    linkOn: true,
    onSendAgain: fn(),
    onStopSharing: fn(),
  },
  play: async ({ args }) => {
    const dialog = await page().findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Send again, to Noor Haddad" }),
    );
    await expect(args.onSendAgain).toHaveBeenCalledWith("noor");
    await expect(within(dialog).queryByRole("button", { name: "Remove Sam Okafor" })).toBeNull();
  },
};

/** The whole organization can find it. */
export const WholeOrganization: Story = {
  args: { people: [sam, maya], access: "organization" },
};

/** Taking access away asks once, and names who loses it. */
export const RemovingSomeone: Story = {
  args: {
    people: [sam, maya],
    whoLosesAccess: () => "Maya will lose access now. Her 3 comments stay.",
  },
  play: async ({ args }) => {
    await userEvent.click(await page().findByRole("button", { name: "Remove Maya Lindqvist" }));
    const ask = await page().findByRole("alertdialog", { name: "Remove Maya Lindqvist?" });
    await expect(ask).toHaveTextContent("Her 3 comments stay.");
    await expect(args.onRemove).not.toHaveBeenCalled();
    await userEvent.click(within(ask).getByRole("button", { name: "Remove Maya Lindqvist" }));
    await expect(args.onRemove).toHaveBeenCalledWith("maya");
    await waitFor(() => expect(page().queryByRole("alertdialog")).toBeNull());
  },
};

/** Stopping asks, names who is in it, and stands apart from the panel it is on. */
export const StoppingSharing: Story = {
  args: { people: [sam, maya, noor], access: "team", linkOn: true, onStopSharing: fn() },
  play: async ({ args }) => {
    await userEvent.click(await page().findByRole("button", { name: "Stop sharing" }));
    const ask = await page().findByRole("alertdialog", { name: "Stop sharing this session?" });
    await expect(ask).toHaveTextContent("Maya and Noor will lose access.");
    await userEvent.click(within(ask).getByRole("button", { name: "Stop sharing" }));
    await expect(args.onStopSharing).toHaveBeenCalled();
    await waitFor(() => expect(page().queryByRole("alertdialog")).toBeNull());
    await userEvent.click(page().getByRole("button", { name: "Stop sharing" }));
    await seen(() => page().getByRole("alertdialog"));
  },
};

/** Letting fewer people find it asks too. */
export const LettingFewerPeopleFindIt: Story = {
  args: {
    people: [sam, maya],
    access: "organization",
    whoLosesAccess: () => "12 people who found it themselves will lose access. Maya stays.",
  },
  play: async ({ args }) => {
    await userEvent.click(await page().findByRole("radio", { name: /Only people invited/ }));
    const ask = await page().findByRole("alertdialog");
    await expect(ask).toHaveTextContent("Maya stays.");
    await userEvent.click(within(ask).getByRole("button", { name: "Leave it as it is" }));
    await expect(args.onAccessChange).not.toHaveBeenCalled();
    await expect(page().getByRole("radio", { name: /Everyone at Acme/ })).toBeChecked();
    // left asking for the picture
    await waitFor(() => expect(page().queryByRole("alertdialog")).toBeNull());
    await userEvent.click(page().getByRole("radio", { name: /Only people invited/ }));
    await page().findByRole("alertdialog");
  },
};

/** Someone new to Atelier: the email gives them a one-time key. */
export const SomeoneNew: Story = {
  args: { invitedByEmail: "ada@acme.example", onSendEmail: fn() },
  play: async ({ args }) => {
    const field = await page().findByRole("combobox", { name: "Add people by name" });
    await userEvent.type(field, "li@acme.example");
    await userEvent.click(await page().findByRole("option", { name: /li@acme.example/ }));
    await expect(args.onInvite).toHaveBeenCalledWith({ email: "li@acme.example" });
    // the field is empty again, ready for the next person
    await expect(page().getByRole("combobox", { name: "Add people by name" })).toHaveValue("");
    await userEvent.click(page().getByRole("button", { name: "Send the email" }));
    await expect(args.onSendEmail).toHaveBeenCalled();
  },
};

/** The organization turns those emails off, which leaves Copy link. */
export const EmailsTurnedOff: Story = {
  args: { invitedByEmail: "ada@acme.example" },
  play: async () => {
    await seen(() => page().getByRole("button", { name: "Copy link" }));
    await expect(page().queryByRole("button", { name: "Send the email" })).toBeNull();
  },
};

/** Someone outside the organization cannot be invited yet, and it says so. */
export const OutsideTheOrganization: Story = {
  play: async ({ args }) => {
    const field = await page().findByRole("combobox", { name: "Add people by name" });
    await userEvent.type(field, "kim@elsewhere.example");
    await seen(() => page().getByText("Only people at Acme can join for now."));
    await userEvent.keyboard("{Enter}");
    await expect(args.onInvite).not.toHaveBeenCalled();
  },
};

/** The viewer is not the owner: everything can be read, and nothing changed. */
export const NotTheOwner: Story = {
  args: {
    people: [
      { ...sam, you: false },
      { ...maya, you: true },
    ],
    access: "team",
    linkOn: true,
    readOnlyFor: "Sam",
  },
  play: async () => {
    await seen(() => page().getByText("Ask Sam to change sharing."));
    await expect(page().queryByRole("combobox")).toBeNull();
    await expect(page().queryByRole("button", { name: /Remove/ })).toBeNull();
    for (const toggle of page().getAllByRole("switch")) {
      await expect(toggle).toHaveAttribute("aria-disabled", "true");
    }
  },
};

/** The organization decides who can find sessions, and turned off other people's agents. */
export const DecidedByTheOrganization: Story = {
  args: {
    accessLocked: "Acme keeps sessions to people who are invited. An admin set this.",
    agentsOff: true,
  },
};

/** The organization limits which agents can join. */
export const AgentsLimited: Story = {
  args: { agentsNote: "Acme allows Claude and Codex. An admin set this." },
};

/** Once shared, the same content opens under the people button. */
export const UnderThePeopleButton: Story = {
  render: (args) => (
    <Stage>
      <div style={{ display: "flex", justifyContent: "flex-end", maxWidth: 520 }}>
        <SharePopover
          session="Empty cart state"
          trigger={<IconButton icon={Share} label="Share, 2 people here" />}
        >
          <SharePanel {...args} people={[sam, maya]} access="team" onStopSharing={fn()} />
        </SharePopover>
      </div>
    </Stage>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Share, 2 people here" }),
    );
    await seen(() => page().getByRole("button", { name: "Stop sharing" }));
  },
};

/** A question asked from that menu comes on top of it. */
export const AskingFromTheMenu: Story = {
  ...UnderThePeopleButton,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Share, 2 people here" }),
    );
    await seen(() => page().getByRole("button", { name: "Stop sharing" }));
    await userEvent.click(page().getByRole("button", { name: "Stop sharing" }));
    const ask = await page().findByRole("alertdialog");
    await waitFor(() => expect(ask).toHaveStyle({ opacity: "1" }));
    // nothing covers it: what is at its middle is part of it
    const box = ask.getBoundingClientRect();
    const middle = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    await expect(ask.contains(middle)).toBe(true);
  },
};

function FirstTime() {
  const [open, setOpen] = useState(true);
  return (
    <ShareFirstTime
      open={open}
      joining="Maya Lindqvist"
      onShare={() => setOpen(false)}
      onCancel={() => setOpen(false)}
    />
  );
}

/** The first time a session is shared: who is joining, what they see, and what stays. */
export const TheFirstTime: Story = {
  render: () => <FirstTime />,
  play: async () => {
    const ask = await page().findByRole("alertdialog", {
      name: "Share this session with Maya Lindqvist?",
    });
    await waitFor(() => expect(within(ask).getByRole("button", { name: "Not now" })).toHaveFocus());
    await expect(ask).toHaveAccessibleDescription(/Atelier cannot read it/);
  },
};
