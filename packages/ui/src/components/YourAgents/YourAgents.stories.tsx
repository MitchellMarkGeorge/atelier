import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { AgentMark } from "../AgentPicker/index.ts";
import { Button } from "../Button/index.ts";
import { CodeSnippet } from "../CodeBlock/index.ts";
import { Icon } from "../Icon/index.ts";
import { Account } from "../Icon/icons.ts";
import { AgentConnection, type AgentConnectionProps } from "./AgentConnection.tsx";
import {
  AccountFacts,
  ApiKeyForm,
  SetupCard,
  SetupLayout,
  SetupRow,
  SignInMethods,
  type SetupRowProps,
} from "./YourAgents.tsx";

const claude = { name: "Claude" };
const next = [{ name: "Codex" }, { name: "Antigravity" }];

const change = (what: string) => (
  <Button variant="ghost" size="sm" aria-label={`Change ${what}`}>
    Change
  </Button>
);
const installed: Omit<SetupRowProps, "mark" | "name"> = {
  detail: "/usr/local/bin/claude · 2.4.1",
  state: { tone: "ok", label: "Installed" },
  action: change("which copy of Claude Code"),
};

/** The one card of rows, with the program and the account as each story has them. */
function Rows({
  program = installed,
  account,
}: {
  program?: Omit<SetupRowProps, "mark" | "name">;
  account?: Omit<SetupRowProps, "mark" | "name">;
}) {
  return (
    <SetupCard aria-label="On this Mac">
      <SetupRow mark={<AgentMark name="Claude" />} name="Claude" {...program} />
      {account && <SetupRow mark={<Icon icon={Account} />} name="Claude account" {...account} />}
      {next.map((agent) => (
        <SetupRow
          key={agent.name}
          mark={<AgentMark name={agent.name} />}
          name={agent.name}
          state={{ tone: "quiet", label: "Coming next" }}
        />
      ))}
    </SetupCard>
  );
}

const picture = (installedNow: boolean, account: AgentConnectionProps["account"]) => (
  <AgentConnection agent={claude} installed={installedNow} account={account} next={next} />
);
const footnote = "Nothing leaves this Mac except your agent’s calls to Anthropic.";
const primary = (label: string) => <Button>{label}</Button>;
const later = (label: string) => (
  <>
    <Button variant="ghost">Not now</Button>
    <Button>{label}</Button>
  </>
);

const meta = {
  title: "Onboarding/YourAgents",
  component: SetupLayout,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The screen between the account and the first session: what is on this computer, who pays, and how to change it. The words are a column on the left that starts in the same place on every screen; on the right, Atelier and the agent are joined by a line that says what the rows say. Dashed means not there yet, and a cross means it broke. Every way through setup comes back here. Made of `SetupLayout`, `SetupCard`, `SetupRow` and `AgentConnection`, with `SignInMethods` and `ApiKeyForm` for the screens in between.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ height: 720 }}>
        <Story />
      </div>
    ),
  ],
  args: { heading: "Your agents", footnote, onBack: fn() },
} satisfies Meta<typeof SetupLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Ready: signed in, with what Claude Code reports about the account. */
export const Ready: Story = {
  args: {
    lead: "Claude is ready. It runs on your Claude Max plan.",
    children: (
      <Rows
        account={{
          detail: "Claude Max plan",
          state: { tone: "ok", label: "Signed in" },
          action: change("the Claude account"),
          children: (
            <AccountFacts
              facts={[
                { label: "Email", value: "sam@acme.example" },
                { label: "Organization", value: "Acme" },
                { label: "Signed in until", value: "About 23 March" },
              ]}
            />
          ),
        }}
      />
    ),
    actions: primary("Continue"),
    picture: picture(true, "working"),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Your agents");
    await expect(
      canvas.getByRole("img", { name: "Atelier and Claude are connected." }),
    ).toBeVisible();
    await expect(canvas.getByText("Email").tagName).toBe("DT");
    await userEvent.click(canvas.getByRole("button", { name: "Back" }));
    await expect(args.onBack).toHaveBeenCalled();
  },
};

/** An API key pays, and not the plan. */
export const OnAnApiKey: Story = {
  args: {
    lead: "Claude is ready. An API key pays, not your plan.",
    children: (
      <Rows
        account={{
          detail: "An API key pays, not your plan",
          state: { tone: "ok", label: "Key works" },
          action: change("the Claude account"),
          children: (
            <AccountFacts
              facts={[
                { label: "Key", value: "Ends in 4Qx7" },
                { label: "Set in", value: "ANTHROPIC_API_KEY, in ~/.zshrc" },
              ]}
            />
          ),
        }}
      />
    ),
    actions: primary("Continue"),
    picture: picture(true, "working"),
  },
};

/** A cloud account pays. */
export const OnACloud: Story = {
  args: {
    lead: "Claude is ready. Your AWS account pays.",
    children: (
      <Rows
        account={{
          detail: "Your AWS account pays",
          state: { tone: "ok", label: "Signed in" },
          action: change("the Claude account"),
          children: (
            <AccountFacts
              facts={[
                { label: "Provider", value: "Amazon Bedrock" },
                { label: "Region", value: "eu-west-1" },
              ]}
            />
          ),
        }}
      />
    ),
    actions: primary("Continue"),
    picture: picture(true, "working"),
  },
};

/** Looking: usually under a second. */
export const Looking: Story = {
  args: {
    lead: "Looking for agents on this Mac.",
    children: <Rows program={{ state: { tone: "busy", label: "Looking" } }} />,
    picture: picture(false, "none"),
  },
};

/** Installed, and not signed in. */
export const NotSignedIn: Story = {
  args: {
    lead: "Claude is on this Mac. Sign in to say who pays for it.",
    children: (
      <Rows
        account={{ detail: "No account yet", state: { tone: "attention", label: "Not signed in" } }}
      />
    ),
    actions: later("Sign in with Claude Code"),
    picture: picture(true, "none"),
  },
};

const methods = [
  { value: "plan", label: "Your Claude plan", description: "Pro, Max, Team or Enterprise" },
  { value: "console", label: "Anthropic Console", description: "Pay for what you use" },
  { value: "sso", label: "Your company’s sign-in", description: "Single sign-on" },
  { value: "cloud", label: "A cloud account", description: "Amazon, Google or Microsoft pays" },
];
function Methods() {
  const [value, setValue] = useState("plan");
  return <SignInMethods methods={methods} value={value} onValueChange={setValue} />;
}

/** Signing in: the four ways the agent offers. */
export const HowToSignIn: Story = {
  args: {
    heading: "Sign in with Claude Code",
    lead: "It opens Anthropic’s page in your browser. Atelier never sees the login.",
    children: <Methods />,
    actions: primary("Open the browser"),
    picture: picture(true, "none"),
  },
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole("radiogroup", { name: "How to sign in" });
    const cloud = within(group).getByRole("radio", { name: /A cloud account/ });
    await userEvent.click(within(group).getByText("A cloud account"));
    await expect(cloud).toBeChecked();
  },
};

/** Finishing in the browser. It has no field for a code. */
export const FinishingInTheBrowser: Story = {
  args: {
    heading: "Finish in your browser",
    lead: "This screen moves on by itself. If the page shows a code, finish in a terminal instead.",
    actions: (
      <>
        <Button variant="ghost">Cancel</Button>
        <Button variant="outline">Open the page again</Button>
      </>
    ),
    picture: picture(true, "none"),
  },
};

const install = "curl -fsSL https://claude.ai/install.sh | bash";
const missing: Omit<SetupRowProps, "mark" | "name"> = {
  detail: "Claude Code is not on this Mac",
  state: { tone: "attention", label: "Not installed" },
};

/** Nothing installed: the maker's own installer, with the same command shown in full. */
export const NothingInstalled: Story = {
  args: {
    lead: "Atelier needs an agent to work with. This runs Anthropic’s own installer, unchanged.",
    children: (
      <>
        <Rows program={missing} />
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
          <span style={{ font: "var(--type-caption)", color: "var(--muted-foreground)" }}>
            Or run it yourself
          </span>
          <CodeSnippet code={install} language="sh" label="Install command" />
        </div>
      </>
    ),
    actions: later("Install Claude Code"),
    picture: picture(false, "none"),
  },
};

/** Installing: it can be stopped. */
export const Installing: Story = {
  args: {
    lead: "Installing Claude Code. This usually takes under a minute.",
    children: (
      <Rows
        program={{
          detail: "Downloading 2.4.1",
          state: { tone: "busy", label: "Installing" },
          action: (
            <Button variant="outline" size="sm" aria-label="Stop installing">
              Stop
            </Button>
          ),
        }}
      />
    ),
    picture: picture(false, "none"),
  },
};

/** After Not now: Install is on the row, and Continue is below. */
export const AfterNotNow: Story = {
  args: {
    lead: "You can look around. A session needs an agent.",
    children: (
      <Rows
        program={{
          ...missing,
          action: (
            <Button variant="outline" size="sm" aria-label="Install Claude Code">
              Install
            </Button>
          ),
        }}
      />
    ),
    actions: primary("Continue"),
    picture: picture(false, "none"),
  },
};

/** It needs an update, which comes before signing in. */
export const NeedsAnUpdate: Story = {
  args: {
    lead: "This copy of Claude Code is too old to sign in from Atelier.",
    children: (
      <Rows
        program={{
          detail: "/usr/local/bin/claude · 1.8.0 · Atelier needs 2.2 or later",
          state: { tone: "attention", label: "Needs an update" },
        }}
      />
    ),
    actions: later("Update Claude Code"),
    picture: picture(false, "none"),
  },
};

/** The sign-in was lost: the line breaks. Later launches show only the row that failed, with no Back. */
export const SignedOut: Story = {
  args: {
    lead: "Claude Code signed you out. Your sessions are as you left them.",
    children: (
      <SetupCard aria-label="On this Mac">
        <SetupRow
          mark={<Icon icon={Account} />}
          name="Claude account"
          detail="Signed out on 3 December"
          state={{ tone: "broken", label: "Signed out" }}
        />
      </SetupCard>
    ),
    actions: later("Sign in with Claude Code"),
    picture: picture(true, "broken"),
  },
  render: ({ onBack: _onBack, ...args }) => <SetupLayout {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: "Back" })).toBeNull();
    await expect(canvas.getByRole("img", { name: /is broken/ })).toBeVisible();
  },
};

/** Offline. */
export const Offline: Story = {
  args: {
    lead: "This Mac is offline. Claude needs the internet to answer.",
    children: (
      <Rows
        account={{ detail: "Claude Max plan", state: { tone: "attention", label: "Offline" } }}
      />
    ),
    actions: later("Try again"),
    picture: picture(true, "none"),
  },
};

const keyScreen = (form: ReactNode, connection: AgentConnectionProps["account"]) => ({
  heading: "Use an API key",
  lead: "The key pays for what Claude uses, not your plan.",
  children: form,
  picture: picture(true, connection),
});
const onKey = fn();

/** A key is needed. The field is hidden until it is revealed. */
export const KeyNeeded: Story = {
  args: {
    ...keyScreen(<ApiKeyForm id="key" onSubmit={onKey} />, "none"),
    actions: (
      <Button type="submit" form="key">
        Test and use it
      </Button>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByLabelText("API key", { selector: "input" });
    await expect(field).toHaveAttribute("type", "password");
    await userEvent.type(field, "sk-example-4Qx7");
    await userEvent.click(canvas.getByRole("button", { name: "Show the key" }));
    await expect(field).toHaveAttribute("type", "text");
    await userEvent.click(canvas.getByRole("button", { name: "Hide the key" }));
    await userEvent.click(canvas.getByRole("button", { name: "Test and use it" }));
    await expect(onKey).toHaveBeenCalledWith("sk-example-4Qx7");
  },
};

/** The key is being tested. */
export const KeyChecking: Story = {
  args: {
    ...keyScreen(<ApiKeyForm state="checking" />, "none"),
    actions: <Button busy>Testing it</Button>,
  },
};

/** The key was rejected: the line has a cross, and the field says what to do. */
export const KeyRejected: Story = {
  args: {
    ...keyScreen(<ApiKeyForm state="rejected" />, "broken"),
    actions: primary("Test and use it"),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent("rejected");
  },
};

/** The key works, and its account is out of credit. */
export const KeyOutOfCredit: Story = {
  args: {
    ...keyScreen(<ApiKeyForm state="out-of-credit" />, "broken"),
    actions: primary("Test it again"),
  },
};

/** In a narrow window the picture goes. */
export const Narrow: Story = {
  args: Ready.args ?? {},
  decorators: [
    (Story) => (
      <div style={{ width: 620, height: "100%" }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("img", { name: /connected/ })).toBeNull();
  },
};

function MovingOn() {
  const [done, setDone] = useState(false);
  return (
    <SetupLayout
      heading={done ? "Your agents" : "Finish in your browser"}
      lead={done ? "Claude is ready. It runs on your Claude Max plan." : "It moves on by itself."}
      actions={<Button onClick={() => setDone(true)}>Finish</Button>}
      picture={
        <AgentConnection
          agent={claude}
          installed
          account={done ? "working" : "none"}
          looking={!done}
          next={next}
        />
      }
    />
  );
}

/**
 * A screen that changes by itself has its new heading read out. The dashes flow while Atelier
 * waits, then the line is drawn and the tick settles.
 */
export const ChangingByItself: Story = {
  render: () => <MovingOn />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Finish" }));
    await expect(await canvas.findAllByText("Your agents")).toHaveLength(2);
  },
};
