import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import {
  AccountSettings,
  DeleteAccountDialog,
  NoAccountSettings,
  SignOutDialog,
} from "../../components/AccountSettings/index.ts";
import { AgentMark, AgentPicker } from "../../components/AgentPicker/index.ts";
import { AppSidebar, type AppSidebarProps } from "../../components/AppSidebar/index.ts";
import { Button, IconButton } from "../../components/Button/index.ts";
import { Home } from "../../components/Home/index.ts";
import { Icon } from "../../components/Icon/index.ts";
import {
  Account,
  Add,
  Appearance,
  Desktop,
  Key,
  NewSession,
  Tool,
  Trust,
  TrustEdit,
} from "../../components/Icon/icons.ts";
import { ImportSessions, ImportStatus } from "../../components/ImportSessions/index.ts";
import { Inbox, InboxEmpty, InboxItem } from "../../components/InboxItem/index.ts";
import { McpServerList } from "../../components/McpServers/index.ts";
import { ProjectSettings } from "../../components/ProjectSettings/index.ts";
import { PromptComposer, PromptComposerTray } from "../../components/PromptComposer/index.ts";
import { BranchPicker, ProjectPicker } from "../../components/RepoPicker/index.ts";
import { AgentAccountRow, AgentAccounts } from "../../components/ProviderKeys/index.ts";
import { RunnerCard } from "../../components/RunnerCard/index.ts";
import { SessionShell, SessionThread } from "../../components/SessionShell/index.ts";
import {
  SettingsGroup,
  SettingsLayout,
  SettingsPage,
  SettingsRow,
} from "../../components/SettingsLayout/index.ts";
import { FinishInBrowser, SignUp } from "../../components/SignUp/index.ts";
import { StartNotice } from "../../components/StartNotice/index.ts";
import { Switch } from "../../components/Switch/index.ts";
import { Steps, TimelineStep, Turn } from "../../components/TimelineStep/index.ts";
import { Message, MessageBody } from "../../components/Message/index.ts";
import { TextGeneratorList } from "../../components/TextGenerators/index.ts";
import { TopBar, TopBarHeading, TopBarSpacer } from "../../components/TopBar/index.ts";
import { Welcome } from "../../components/Welcome/index.ts";
import {
  AgentConnection,
  SetupCard,
  SetupLayout,
  SetupRow,
} from "../../components/YourAgents/index.ts";
import { JONAS, NOOR, SAM, projects, sharedWithMe, toReview } from "./data.tsx";
import { Lead, SessionScreen, StatusLine } from "./SessionScreen.tsx";
import styles from "./screens.module.css";

const meta = {
  title: "Screens/App",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The rest of the app, whole: the first run, Home, the Inbox and Settings. These are only in Storybook: they are put together from the package's own components with made-up words, to see how the components sit together.",
      },
    },
  },
  globals: { viewport: { value: "wide", isRotated: false } },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** One page in the app's frame, beside the sidebar. */
function AppPage({
  sidebar,
  children,
}: {
  sidebar: Partial<AppSidebarProps>;
  children: ReactNode;
}) {
  return (
    <div className={styles.screen}>
      <SessionShell
        sidebar={
          <AppSidebar
            projects={projects()}
            account={SAM}
            onNewSession={() => {}}
            onSearch={() => {}}
            onOpenFolder={() => {}}
            onSettings={() => {}}
            {...sidebar}
          />
        }
        thread={children}
      />
    </div>
  );
}

const shared: Partial<AppSidebarProps> = {
  toReview,
  shared: sharedWithMe,
  inboxCount: 2,
  onInbox: () => {},
};

function HomePage({ onStart, notice }: { onStart?: (text: string) => void; notice?: ReactNode }) {
  return (
    <Home
      heading="Start with what you want made"
      header={
        <TopBar hairline={false} aria-label="Home">
          <Lead />
          <TopBarSpacer />
        </TopBar>
      }
      {...(notice === undefined ? {} : { notice })}
    >
      <PromptComposerTray
        where={
          <>
            <ProjectPicker
              projects={[
                { id: "storefront", name: "acme/storefront", path: "~/code/storefront" },
                { id: "tokens", name: "acme/design-tokens", path: "~/code/design-tokens" },
              ]}
              project="storefront"
            />
            <BranchPicker value={{ kind: "new", branch: "main" }} branches={["main"]} />
          </>
        }
      >
        <PromptComposer
          variant="home"
          placeholder="Describe a change, a bug to fix or a question about the code"
          {...(onStart ? { onSubmit: onStart } : {})}
          start={
            <>
              <IconButton icon={Add} label="Add a file, a mention or a command" size="sm" />
              <AgentPicker
                agents={[{ id: "claude", name: "Claude", account: "Claude Max" }]}
                agent="claude"
                models={[{ id: "medium", name: "Medium" }]}
                model="medium"
              />
              <Button variant="ghost" size="sm">
                <Icon icon={TrustEdit} />
                Allow edits
              </Button>
            </>
          }
        />
      </PromptComposerTray>
    </Home>
  );
}

/** Home, for someone with sessions of their own and other people's. New session is where they are. */
export const HomeScreen: Story = {
  name: "Home",
  render: () => (
    <AppPage sidebar={{ ...shared, currentPage: "home" }}>
      <HomePage
        notice={
          <StartNotice
            facts={[
              {
                id: "uncommitted",
                title: "3 uncommitted changes in your folder are not included",
                detail: "This session starts from main, as it is on GitHub.",
                actions: [
                  { label: "See them", onPress: () => {} },
                  { label: "Include them", onPress: () => {} },
                ],
              },
            ]}
          />
        }
      />
    </AppPage>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: /^New session/ }),
    ).toHaveAttribute("aria-current", "page");
  },
};

/** Home the first time: no sessions, nothing shared, and so no Inbox. */
export const FirstSession: Story = {
  render: () => (
    <AppPage
      sidebar={{
        projects: [{ id: "storefront", name: "acme/storefront", sessions: [] }],
        currentPage: "home",
      }}
    >
      <HomePage />
    </AppPage>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button", { name: /^Inbox/ })).toBeNull();
  },
};

function InboxPage({ children }: { children: ReactNode }) {
  return (
    <SessionThread
      aria-label="Inbox"
      header={
        <TopBar>
          <Lead />
          <TopBarHeading>Inbox</TopBarHeading>
        </TopBar>
      }
    >
      <div className={styles.page}>{children}</div>
    </SessionThread>
  );
}

/** Everything that wants the viewer, from any session, with approvals first. */
export const InboxScreen: Story = {
  name: "Inbox",
  render: () => (
    <AppPage sidebar={{ ...shared, currentPage: "inbox" }}>
      <InboxPage>
        <Inbox>
          <InboxItem
            kind="approval"
            title="Approve push to origin"
            time="40s"
            note="Empty cart state"
            unread
          >
            <Button size="sm">Approve once</Button>
            <Button variant="outline" size="sm">
              Refuse
            </Button>
          </InboxItem>
          <InboxItem
            kind="mention"
            title="Jonas asked you to review Wishlist: share by link"
            time="1h"
            person={JONAS}
            note="4 files · tests pass"
            unread
          />
          <InboxItem
            kind="ready"
            title="Search: debounce suggestions is ready"
            time="21m"
            note="Codex finished · 2 files"
          />
          <InboxItem
            kind="comment"
            title="Noor commented on EmptyCart.tsx"
            time="3h"
            person={NOOR}
            note="Line 7 · “Should this be a heading?”"
          />
        </Inbox>
      </InboxPage>
    </AppPage>
  ),
};

/** Nothing needs the viewer. */
export const InboxClear: Story = {
  render: () => (
    <AppPage sidebar={{ ...shared, inboxCount: 0, currentPage: "inbox" }}>
      <InboxPage>
        <InboxEmpty />
      </InboxPage>
    </AppPage>
  ),
};

const claude = {
  name: "Claude",
  program: "Claude Code",
  maker: "Anthropic",
  signInCommand: "claude auth login",
};

function AccountPage() {
  const [signedIn, setSignedIn] = useState(true);
  const [asking, setAsking] = useState<"sign-out" | "delete">();
  const leave = () => {
    setAsking(undefined);
    setSignedIn(false);
  };
  return (
    <SettingsPage
      title="Account"
      description={
        signedIn
          ? "Your account is for sharing sessions and joining other people’s."
          : "You are working without one. Nothing on this computer needs it."
      }
    >
      {signedIn ? (
        <AccountSettings
          person={{ ...SAM, detail: "@samokafor · name and picture come from GitHub" }}
          emails={["sam@acme.example"]}
          email="sam@acme.example"
          devices={[
            { id: "mac", name: "Sam’s MacBook", kind: "this", online: true },
            { id: "web", name: "Chrome on macOS", kind: "browser", detail: "Web · used today" },
          ]}
          onSignOut={() => setAsking("sign-out")}
          onDelete={() => setAsking("delete")}
        />
      ) : (
        <NoAccountSettings onService={() => setSignedIn(true)} />
      )}
      <SignOutDialog
        open={asking === "sign-out"}
        shared={2}
        onSignOut={leave}
        onCancel={() => setAsking(undefined)}
      />
      <DeleteAccountDialog
        open={asking === "delete"}
        handle="samokafor"
        shared={2}
        onDelete={leave}
        onCancel={() => setAsking(undefined)}
      />
    </SettingsPage>
  );
}

function AgentPage() {
  const [on, setOn] = useState(true);
  return (
    <SettingsPage
      title="Agent and account"
      description="Atelier runs the agent you have installed, on the account it is signed in to."
    >
      <AgentAccounts
        aria-label="Claude"
        connection={{
          agent: { name: "Claude" },
          installed: true,
          account: "working",
          next: [{ name: "Codex" }],
        }}
      >
        <SetupRow
          mark={<AgentMark name="Claude" />}
          name="Claude"
          detail="/usr/local/bin/claude"
          state={{ tone: "ok", label: "2.4.1" }}
        />
        <AgentAccountRow
          agent={claude}
          account={{ kind: "signed-in", who: "sam@acme.example", plan: "Claude Max" }}
        />
      </AgentAccounts>
      <SettingsGroup plain heading="Text generators, for titles and commit messages">
        <TextGeneratorList
          agent="Claude"
          generators={[
            {
              id: "openrouter",
              name: "OpenRouter",
              keyEnds: "7Kd2",
              on,
              state: { kind: "works" },
            },
          ]}
          onEnabledChange={(_, next) => setOn(next)}
        />
      </SettingsGroup>
    </SettingsPage>
  );
}

function NewSessionsPage() {
  const [project, setProject] = useState(false);
  if (!project) {
    return (
      <SettingsPage title="New sessions" description="How a session starts, in every project.">
        <SettingsGroup heading="Projects">
          <SettingsRow button label="acme/storefront" description="~/code/storefront">
            <Button
              variant="outline"
              size="sm"
              aria-label="Settings for acme/storefront"
              onClick={() => setProject(true)}
            >
              Settings
            </Button>
          </SettingsRow>
        </SettingsGroup>
      </SettingsPage>
    );
  }
  return (
    <SettingsPage
      title="acme/storefront"
      parent={{ label: "New sessions", onPress: () => setProject(false) }}
    >
      <ProjectSettings
        name="acme/storefront"
        folder="~/code/storefront"
        repositories={[
          {
            id: "storefront",
            name: "acme/storefront",
            path: "storefront",
            branch: "main",
            branches: ["main", "release/2.4"],
            included: true,
            commands: { setUp: "pnpm install", run: "pnpm dev" },
          },
        ]}
        onAddRepository={() => {}}
        branchPrefix="atelier/"
        branchPrefixes={[{ value: "atelier/", label: "atelier/" }]}
        permissions="edit"
        permissionModes={[{ value: "edit", label: "Allow edits" }]}
        files={[
          {
            id: "env",
            path: ".env.local",
            detail: "Not in git, and the project needs it to run",
          },
        ]}
      />
    </SettingsPage>
  );
}

function Settings({ start = "agent" }: { start?: string }) {
  const [section, setSection] = useState(start);
  const pages: Record<string, ReactNode> = {
    account: <AccountPage />,
    agent: <AgentPage />,
    sessions: <NewSessionsPage />,
    trust: (
      <SettingsPage
        title="Trust defaults"
        description="What other people's agents may do in your sessions."
      >
        <SettingsGroup>
          <SettingsRow
            label="People can bring their own agents"
            description="An agent someone brings can read and answer. It never changes your code."
          >
            <Switch defaultChecked />
          </SettingsRow>
          <SettingsRow
            label="Risky actions always wait for me"
            description="Pushes, deletes outside the worktree, network installs."
          >
            <Switch defaultChecked />
          </SettingsRow>
        </SettingsGroup>
      </SettingsPage>
    ),
    mcp: (
      <SettingsPage title="MCP servers" description="Other tools your agent can use.">
        <McpServerList
          aria-label="All your projects"
          servers={[
            { id: "linear", name: "Linear", state: "connected", detail: "mcp.linear.example" },
            {
              id: "playwright",
              name: "Playwright",
              state: "off",
              detail: "Runs on this computer",
            },
          ]}
        />
      </SettingsPage>
    ),
    computers: (
      <SettingsPage title="Computers" description="Where your sessions run.">
        <RunnerCard
          name="Sam’s MacBook"
          thisOne
          state={{ kind: "busy", sessions: 2 }}
          agents={[{ name: "Claude", installed: true }]}
          repositories={["acme/storefront"]}
          version="0.9.2"
        />
      </SettingsPage>
    ),
  };
  return (
    <div className={styles.screen}>
      <SettingsLayout
        sections={[
          { id: "account", label: "Account", icon: Account, group: "You" },
          { id: "appearance", label: "Appearance", icon: Appearance, group: "You" },
          { id: "agent", label: "Agent and account", icon: Key, group: "This Mac" },
          { id: "sessions", label: "New sessions", icon: NewSession, group: "This Mac" },
          { id: "computers", label: "Computers", icon: Desktop, group: "This Mac" },
          { id: "trust", label: "Trust defaults", icon: Trust, group: "This Mac" },
          { id: "mcp", label: "MCP servers", icon: Tool, group: "This Mac" },
        ]}
        section={section}
        onSectionChange={(next) => {
          if (next in pages) setSection(next);
        }}
        onClose={() => {}}
      >
        {pages[section]}
      </SettingsLayout>
    </div>
  );
}

/** Settings. Its sections can be moved between, apart from Appearance. */
export const SettingsScreen: Story = {
  name: "Settings",
  render: () => <Settings />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of [
      "Account",
      "New sessions",
      "Trust defaults",
      "MCP servers",
      "Computers",
      "Agent and account",
    ]) {
      await userEvent.click(canvas.getByRole("button", { name }));
      await expect(canvas.getByRole("heading", { level: 1, name })).toBeVisible();
    }
  },
};

/** The Account page. Signing out leads to the page without one. */
export const SettingsAccount: Story = {
  render: () => <Settings start="account" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Sign out" }));
    await expect(await canvas.findByRole("button", { name: "Continue with GitHub" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Continue with GitHub" }));
  },
};

/** A project's page, inside New sessions. */
export const SettingsProject: Story = {
  render: () => <Settings start="sessions" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Settings for acme/storefront" }));
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("acme/storefront");
  },
};

type Step = "welcome" | "account" | "browser" | "agents" | "home" | "session";

function FirstRunFlow() {
  const [step, setStep] = useState<Step>("welcome");
  const [prompt, setPrompt] = useState("");
  const [importing, setImporting] = useState<"offered" | "choosing" | "reading" | "put-away">(
    "offered",
  );
  if (step === "welcome") {
    return (
      <div className={styles.screen}>
        <Welcome onGetStarted={() => setStep("account")} />
      </div>
    );
  }
  if (step === "account") {
    return (
      <div className={styles.screen}>
        <SignUp
          onService={() => setStep("browser")}
          onSkip={() => setStep("agents")}
          onBack={() => setStep("welcome")}
        />
      </div>
    );
  }
  if (step === "browser") {
    return (
      <div className={styles.screen}>
        <FinishInBrowser
          service="github"
          onCode={() => setStep("agents")}
          onSkip={() => setStep("agents")}
          onBack={() => setStep("account")}
        />
      </div>
    );
  }
  if (step === "agents") {
    return (
      <div className={styles.screen}>
        <SetupLayout
          heading="Your agents"
          lead="Claude is ready. It runs on your Claude Max plan."
          footnote="Nothing leaves this Mac except your agent’s calls to Anthropic."
          onBack={() => setStep("account")}
          actions={<Button onClick={() => setStep("home")}>Continue</Button>}
          picture={
            <AgentConnection
              agent={{ name: "Claude" }}
              installed
              account="working"
              next={[{ name: "Codex" }]}
            />
          }
        >
          <SetupCard aria-label="On this Mac">
            <SetupRow
              mark={<AgentMark name="Claude" />}
              name="Claude"
              detail="/usr/local/bin/claude · 2.4.1"
              state={{ tone: "ok", label: "Installed" }}
            />
            <SetupRow
              mark={<Icon icon={Account} />}
              name="Claude account"
              detail="Claude Max plan"
              state={{ tone: "ok", label: "Signed in" }}
            />
          </SetupCard>
        </SetupLayout>
      </div>
    );
  }
  if (step === "home") {
    return (
      <AppPage
        sidebar={{
          projects: [{ id: "storefront", name: "acme/storefront", sessions: [] }],
          currentPage: "home",
        }}
      >
        <HomePage
          onStart={(text) => {
            setPrompt(text);
            setStep("session");
          }}
          notice={
            importing === "reading" ? (
              <ImportStatus
                program="Claude Code"
                state={{ kind: "reading", done: 3, total: 14 }}
                onStop={() => setImporting("put-away")}
              />
            ) : (
              <StartNotice
                facts={
                  importing === "put-away"
                    ? []
                    : [
                        {
                          id: "import",
                          title: "You have 14 Claude Code sessions on this computer",
                          detail:
                            "In 1 folder, from the last 30 days. Read them here, or carry on where you stopped.",
                          actions: [
                            { label: "Not now", onPress: () => setImporting("put-away") },
                            { label: "Choose which", onPress: () => setImporting("choosing") },
                          ],
                        },
                      ]
                }
              />
            )
          }
        />
        <ImportSessions
          open={importing === "choosing"}
          program="Claude Code"
          keptFor={30}
          folders={[
            {
              id: "storefront",
              name: "acme/storefront",
              path: "~/code/storefront",
              sessions: 14,
              lastUsed: "yesterday",
            },
          ]}
          onImport={() => setImporting("reading")}
          onCancel={() => setImporting("offered")}
        />
      </AppPage>
    );
  }
  return (
    <SessionScreen
      viewer={SAM}
      files={[]}
      usage={{ context: 0.02 }}
      sidebar={{
        projects: projects()
          .map((project) => ({
            ...project,
            sessions: project.sessions.slice(0, 1),
          }))
          .slice(0, 1),
      }}
      composer={{ agentState: "working" }}
      onNewSession={() => setStep("home")}
      events={[
        <Message key="prompt" label="You said" align="end">
          <MessageBody>{prompt}</MessageBody>
        </Message>,
        <Turn key="live">
          <Steps>
            <TimelineStep kind="read" verb="Reading" target="src/cart" state="live" meta="1s" />
          </Steps>
        </Turn>,
        <StatusLine key="status" state="working">
          Claude is working · 1s
        </StatusLine>,
      ]}
    />
  );
}

/** From the first screen to the first session, to click through: Welcome, an account, Your agents, Home, and work. */
export const FirstRun: Story = {
  render: () => <FirstRunFlow />,
};

/** The same, gone through to its end. */
export const FirstRunToTheEnd: Story = {
  render: () => <FirstRunFlow />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Get started" }));
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Sign up or log in");
    await userEvent.click(canvas.getByRole("button", { name: "Skip for now" }));
    await expect(canvas.getByRole("heading", { level: 1, name: "Your agents" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    await userEvent.click(canvas.getByRole("button", { name: "Choose which" }));
    await userEvent.click(await screen.findByRole("button", { name: "Bring in 14 sessions" }));
    await expect(await canvas.findByText("Reading 3 of 14 sessions")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(canvas.getByRole("textbox"));
    await userEvent.keyboard("Build the empty state for the cart page{Enter}");
    await waitFor(() =>
      expect(canvas.getByRole("main", { name: "Conversation" })).toHaveTextContent(
        "Build the empty state for the cart page",
      ),
    );
    await expect(canvas.getByText("Nothing changed yet")).toBeVisible();
  },
};
