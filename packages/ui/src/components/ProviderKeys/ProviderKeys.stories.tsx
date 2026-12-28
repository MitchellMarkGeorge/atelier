import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { AgentMark } from "../AgentPicker/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Link } from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { SettingsGroup, SettingsPage, SettingsRow } from "../SettingsLayout/index.ts";
import { SetupCard, SetupRow } from "../YourAgents/index.ts";
import {
  AgentAccountRow,
  AgentAccounts,
  ChangeAccountDialog,
  KeyDialog,
  RemoveKeyDialog,
  SignOutAgentDialog,
  type AccountAgent,
  type AgentAccountState,
} from "./ProviderKeys.tsx";

const agent: AccountAgent = {
  name: "Claude",
  program: "Claude Code",
  maker: "Anthropic",
  signInCommand: "claude auth login",
};
const who = "sam@acme.example";
const plan = "Claude Max";

const meta = {
  title: "Settings/ProviderKeys",
  component: AgentAccountRow,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Which account each agent runs on, and whether it works. The agent’s own sign-in and an API key are offered side by side. Atelier never reads or copies the sign-in, and says only what the agent or the provider reports. A key is tested before it is kept. Both stay on this computer.",
      },
    },
  },
  decorators: [
    (Story, { parameters }) =>
      parameters.bare === true ? (
        <Story />
      ) : (
        <div style={{ maxWidth: 560 }}>
          <SetupCard aria-label="Claude">
            <Story />
          </SetupCard>
        </div>
      ),
  ],
  args: { agent, account: { kind: "signed-in", who, plan }, onAction: fn() },
} satisfies Meta<typeof AgentAccountRow>;

export default meta;
type Story = StoryObj<typeof meta>;
const as = (account: AgentAccountState): Story => ({ args: { account } });

/** Signed in, with the account and the plan as the agent reports them. */
export const SignedIn: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Change: Claude, account" }));
    await expect(args.onAction).toHaveBeenLastCalledWith("change");
    await userEvent.click(canvas.getByRole("button", { name: "More for Claude’s account" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out…" }));
    await expect(args.onAction).toHaveBeenLastCalledWith("sign-out");
  },
};

/** The agent does not say whose account it is, so neither does the row. */
export const NobodyNamed: Story = as({ kind: "signed-in", plan: "Claude subscription" });

export const SignedOut: Story = {
  args: { account: { kind: "signed-out" } },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^Sign in/ }));
    await expect(args.onAction).toHaveBeenCalledWith("sign-in");
  },
};

/** The maker's page is open. There is no field for a code: that is between the two of them. */
export const SigningIn: Story = {
  args: { account: { kind: "signing-in" } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("textbox")).toBeNull();
  },
};

export const EndsSoon: Story = as({ kind: "ends-soon", who, plan, when: "around 28 Dec" });

/** The sign-in ended. The line is on the row it is about, with the way out under it. */
export const Ended: Story = {
  args: {
    account: {
      kind: "ended",
      who,
      plan,
      when: "today at 9:12",
      consequence: "2 sessions are paused until you sign in again.",
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("alert")).toHaveTextContent("ended today at 9:12");
    await userEvent.click(canvas.getByRole("button", { name: "Use an API key" }));
    await expect(args.onAction).toHaveBeenCalledWith("use-key");
  },
};

/** The plan's limit, in the agent's own words. */
export const LimitReached: Story = as({
  kind: "limit",
  who,
  plan,
  says: "Claude Code says it resets at 14:00",
});

/** This computer is offline, so nobody knows, and the row says so. */
export const NotChecked: Story = as({ kind: "not-checked", who, plan });

/** A key set on this computer pays instead of the plan. */
export const AnotherKeyPays: Story = as({
  kind: "overridden",
  variable: "ANTHROPIC_API_KEY",
  plan,
});

export const OnAKey: Story = {
  args: { account: { kind: "key", ends: "4Qx7" } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Ends in 4Qx7/)).toBeVisible();
  },
};

export const KeyChecking: Story = as({ kind: "key-checking", ends: "4Qx7" });

export const KeyRejected: Story = as({
  kind: "key-rejected",
  ends: "91c0",
  says: "Anthropic said at 10:02 that it was revoked",
});

export const OutOfCredit: Story = as({ kind: "key-no-credit", ends: "4Qx7" });

export const KeychainLocked: Story = as({ kind: "key-locked" });

/** The company has decided, so there is nothing to press. */
export const SetByTheCompany: Story = {
  args: { account: { kind: "company", detail: "Acme pays, through its own gateway" } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
  },
};

const bare = { bare: true };
const method = fn();
/** Another account. A key is pasted here, and the rest open the maker's page. */
export const ChangingTheAccount: Story = {
  parameters: bare,
  render: () => (
    <ChangeAccountDialog
      open
      agent={agent}
      defaultMethod="plan"
      here={["key"]}
      methods={[
        {
          value: "plan",
          label: "Claude subscription",
          description: "Sign in with the account your plan is on",
        },
        {
          value: "key",
          label: "Anthropic API key",
          description: "Paste one here. It stays in this computer’s keychain",
        },
        { value: "console", label: "Anthropic Console", description: "Pay for what you use" },
        {
          value: "sso",
          label: "Company single sign-on",
          description: "Your company’s own sign-in page",
        },
      ]}
      onContinue={method}
    />
  ),
  play: async () => {
    const dialog = within(await screen.findByRole("dialog", { name: /Which account/ }));
    await expect(dialog.getByRole("button", { name: "Continue in browser" })).toBeVisible();
    await userEvent.click(dialog.getByText("Anthropic API key"));
    await userEvent.click(dialog.getByRole("button", { name: "Continue" }));
    await expect(method).toHaveBeenCalledWith("key");
  },
};

const submit = fn();
/** A key in place of the plan. */
export const UsingAKey: Story = {
  parameters: bare,
  render: () => <KeyDialog open maker="Anthropic" onSubmit={submit} />,
  play: async () => {
    const dialog = within(await screen.findByRole("dialog", { name: "Use an Anthropic API key" }));
    const field = dialog.getByLabelText("API key", { selector: "input" });
    await waitFor(() => expect(field).toHaveFocus());
    await expect(field).toHaveAttribute("type", "password");
    await userEvent.type(field, "sk-ant-4Qx7");
    await userEvent.click(dialog.getByRole("button", { name: "Use this key" }));
    await expect(submit).toHaveBeenCalledWith("sk-ant-4Qx7");
  },
};

/** The new key is tried before the old one goes. */
export const ReplacingAKey: Story = {
  parameters: bare,
  render: () => <KeyDialog open replacing maker="Anthropic" state="checking" />,
};

/** The new key was not taken, and the old one is still there. */
export const NewKeyRejected: Story = {
  parameters: bare,
  render: () => (
    <KeyDialog
      open
      replacing
      maker="Anthropic"
      state="rejected"
      error="Anthropic says this key is not valid. Your old key is still in use."
    />
  ),
};

const signOut = fn();
/** Signing out also signs out the terminal, so it is asked. */
export const SigningOut: Story = {
  parameters: bare,
  render: () => <SignOutAgentDialog open agent={agent} sessions={2} onSignOut={signOut} />,
  play: async () => {
    const dialog = within(await screen.findByRole("alertdialog"));
    await expect(dialog.getByText(/2 running sessions pause/)).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Sign out Claude Code" }));
    await expect(signOut).toHaveBeenCalled();
  },
};

export const RemovingAKey: Story = {
  parameters: bare,
  render: () => <RemoveKeyDialog open agent={agent} account={who} />,
};

/** With no sign-in to go back to. */
export const RemovingTheOnlyKey: Story = {
  parameters: bare,
  render: () => <RemoveKeyDialog open agent={agent} />,
};

const ways = { direct: "Anthropic, directly", gateway: "A gateway" };
function Page({ gateway = false, children }: { gateway?: boolean; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: 640 }}>
      <SettingsPage
        title="Agent and account"
        description="Atelier runs the agent you have installed, on the account it is signed in to."
      >
        {children}
        <SettingsGroup heading="How it connects">
          <SettingsRow
            label="Send requests to"
            description={
              gateway
                ? "Your company may have given you an address and a token"
                : "Change this if your company uses a gateway or its own cloud account"
            }
          >
            <Select items={ways} defaultValue={gateway ? "gateway" : "direct"}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {Object.entries(ways).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsRow>
          {gateway && (
            <>
              <SettingsRow stacked label="Address">
                <Input defaultValue="https://llm.acme.example" />
              </SettingsRow>
              <SettingsRow stacked label="Token" description="Kept in the keychain, like a key.">
                <Input type="password" defaultValue="token-from-acme" autoComplete="off" />
              </SettingsRow>
            </>
          )}
          <SettingsRow
            button
            label="Your Claude Code setup"
            description="Instructions, skills, hooks and memory apply just as they do in the terminal"
          >
            <Button variant="ghost" size="sm">
              <Icon icon={Link} />
              Open its settings
            </Button>
          </SettingsRow>
        </SettingsGroup>
      </SettingsPage>
    </div>
  );
}

const next = [{ name: "Codex" }, { name: "Antigravity" }];
const program = (
  <SetupRow
    mark={<AgentMark name="Claude" />}
    name="Claude"
    detail="/usr/local/bin/claude"
    state={{ tone: "ok", label: "2.4.1" }}
    action={
      <Button variant="ghost" size="sm" aria-label="Change which copy of Claude Code">
        Change
      </Button>
    }
  />
);

/** The whole page: the drawing says what the rows under it say. */
export const ThePage: Story = {
  parameters: { ...bare, layout: "fullscreen" },
  render: (args) => (
    <Page>
      <AgentAccounts
        aria-label="Claude"
        connection={{ agent: { name: "Claude" }, installed: true, account: "working", next }}
      >
        {program}
        <AgentAccountRow {...args} />
      </AgentAccounts>
    </Page>
  ),
};

/** The same page when the sign-in has ended, through a company's gateway. */
export const ThePageWhenItBreaks: Story = {
  parameters: { ...bare, layout: "fullscreen" },
  args: {
    account: {
      kind: "ended",
      who,
      plan,
      when: "today at 9:12",
      consequence: "2 sessions are paused until you sign in again.",
    },
  },
  render: (args) => (
    <Page gateway>
      <AgentAccounts
        aria-label="Claude"
        connection={{ agent: { name: "Claude" }, installed: true, account: "broken", next }}
      >
        {program}
        <AgentAccountRow {...args} />
      </AgentAccounts>
    </Page>
  ),
};
