import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { SettingsPage } from "../SettingsLayout/index.ts";
import {
  AccountSettings,
  DeleteAccountDialog,
  NoAccountSettings,
  SignOutDialog,
} from "./AccountSettings.tsx";

const meta = {
  title: "Settings/AccountSettings",
  component: AccountSettings,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The Account page of Settings. An account is for sharing sessions and joining other people’s, so the page says who is signed in and where, and how to leave. Signing out and deleting the account both say what stays before anything happens, and deleting asks for the handle to be typed.",
      },
    },
  },
  decorators: [
    (Story, { parameters }) => (
      <div style={{ display: "flex", flexDirection: "column", height: 620 }}>
        <SettingsPage
          title="Account"
          description={
            parameters.withoutOne === true
              ? "You are working without one. Nothing on this computer needs it."
              : "Your account is for sharing sessions and joining other people’s."
          }
        >
          <Story />
        </SettingsPage>
      </div>
    ),
  ],
  args: {
    person: {
      name: "Sam Okafor",
      presence: 1,
      detail: "@samokafor · name and picture come from GitHub",
    },
    emails: ["sam@acme.example", "sam@okafor.example"],
    email: "sam@acme.example",
    devices: [
      { id: "mac", name: "Sam’s MacBook Pro", kind: "this", online: true },
      {
        id: "studio",
        name: "studio-linux",
        kind: "computer",
        detail: "Desktop app · last here on 19 Dec",
        online: false,
      },
      { id: "chrome", name: "Chrome on macOS", kind: "browser", detail: "Web · last used today" },
    ],
    onEmailChange: fn(),
    onSignOut: fn(),
    onSignOutDevice: fn(),
    onDelete: fn(),
  },
} satisfies Meta<typeof AccountSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Signed in, on two computers and in a browser. */
export const SignedIn: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("combobox", { name: "Email" })).toHaveTextContent(
      "sam@acme.example",
    );
    // this computer signs out at the top of the page, and the others on their own rows
    await userEvent.click(canvas.getByRole("button", { name: "Sign out on studio-linux" }));
    await expect(args.onSignOutDevice).toHaveBeenCalledWith("studio");
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }));
    await expect(args.onSignOut).toHaveBeenCalled();
  },
};

/** One address, so there is nothing to choose. */
export const OneEmail: Story = {
  args: {
    person: { name: "Sam Okafor", presence: 1, detail: "Signs in with a code sent by email" },
    emails: ["sam@acme.example"],
    devices: [{ id: "mac", name: "Sam’s MacBook Pro", kind: "this", online: true }],
  },
};

const service = fn();
/** No account. What one adds is said here once, and not in a banner anywhere else. */
export const WithoutAnAccount: Story = {
  parameters: { withoutOne: true },
  render: () => <NoAccountSettings onService={service} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Continue with GitHub" }),
    );
    await expect(service).toHaveBeenCalledWith("github");
  },
};

const signOut = fn();
/** Signing out: what stays comes first. */
export const SigningOut: Story = {
  render: () => <SignOutDialog open shared={2} onSignOut={signOut} />,
  play: async () => {
    const dialog = within(await screen.findByRole("alertdialog", { name: /Sign out/ }));
    await expect(dialog.getByText(/2 shared sessions stay open to read/)).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Sign out" }));
    await expect(signOut).toHaveBeenCalled();
  },
};

/** Signing out with nothing shared. */
export const SigningOutAlone: Story = {
  render: () => <SignOutDialog open />,
};

const remove = fn();
/** Deleting the account: the handle has to be typed. */
export const Deleting: Story = {
  render: () => <DeleteAccountDialog open handle="samokafor" shared={2} onDelete={remove} />,
  play: async () => {
    const dialog = within(await screen.findByRole("alertdialog", { name: /Delete your/ }));
    const button = dialog.getByRole("button", { name: "Delete account" });
    await expect(button).toBeDisabled();
    const field = dialog.getByRole("textbox", { name: "Type samokafor to go on" });
    await userEvent.type(field, "samokafo{Enter}");
    await expect(remove).not.toHaveBeenCalled();
    await userEvent.type(field, "r");
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await expect(remove).toHaveBeenCalled();
  },
};

/** It was not deleted. */
export const NotDeleted: Story = {
  render: () => (
    <DeleteAccountDialog
      open
      handle="samokafor"
      shared={1}
      error="Your account was not deleted. Check that you are online, then try again."
    />
  ),
};
