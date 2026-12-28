import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { AgentMark, AgentPicker } from "../../components/AgentPicker/index.ts";
import { AppSidebar, type AppSidebarProps } from "../../components/AppSidebar/index.ts";
import { Button, IconButton } from "../../components/Button/index.ts";
import { EmptyState } from "../../components/EmptyState/index.ts";
import { Home } from "../../components/Home/index.ts";
import { Icon } from "../../components/Icon/index.ts";
import {
  Account,
  Add,
  Agent,
  Appearance,
  Desktop,
  Tool,
  Trust,
  TrustEdit,
} from "../../components/Icon/icons.ts";
import { Inbox, InboxEmpty, InboxItem } from "../../components/InboxItem/index.ts";
import { McpServerList } from "../../components/McpServers/index.ts";
import { PromptComposer, PromptComposerTray } from "../../components/PromptComposer/index.ts";
import { BranchPicker, ProjectPicker } from "../../components/RepoPicker/index.ts";
import { SessionShell, SessionThread } from "../../components/SessionShell/index.ts";
import {
  SettingsGroup,
  SettingsLayout,
  SettingsPage,
  SettingsRow,
} from "../../components/SettingsLayout/index.ts";
import { StartNotice } from "../../components/StartNotice/index.ts";
import { Switch } from "../../components/Switch/index.ts";
import { Steps, TimelineStep, Turn } from "../../components/TimelineStep/index.ts";
import { Message, MessageBody } from "../../components/Message/index.ts";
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

function Settings({ start = "agent" }: { start?: string }) {
  const [section, setSection] = useState(start);
  const pages: Record<string, ReactNode> = {
    agent: (
      <SettingsPage
        title="Agent and account"
        description="The agents on this computer, and who pays for them."
      >
        <SetupCard aria-label="On this Mac">
          <SetupRow
            mark={<AgentMark name="Claude" />}
            name="Claude"
            detail="Claude Max plan · sam@acme.example"
            state={{ tone: "ok", label: "Signed in" }}
            action={
              <Button variant="ghost" size="sm" aria-label="Change the Claude account">
                Change
              </Button>
            }
          />
          <SetupRow
            mark={<AgentMark name="Codex" />}
            name="Codex"
            state={{ tone: "quiet", label: "Coming next" }}
          />
        </SetupCard>
      </SettingsPage>
    ),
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
        <EmptyState illustration="offline" mark={false} title="Only this computer">
          Sessions run here. Another computer you sign in on shows up by itself.
        </EmptyState>
      </SettingsPage>
    ),
  };
  return (
    <div className={styles.screen}>
      <SettingsLayout
        sections={[
          { id: "account", label: "Account", icon: Account },
          { id: "agent", label: "Agent and account", icon: Agent },
          { id: "computers", label: "Computers", icon: Desktop },
          { id: "trust", label: "Trust defaults", icon: Trust },
          { id: "mcp", label: "MCP servers", icon: Tool },
          { id: "appearance", label: "Appearance", icon: Appearance },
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

/** Settings. Its sections can be moved between, apart from Account and Appearance. */
export const SettingsScreen: Story = {
  name: "Settings",
  render: () => <Settings />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of ["Trust defaults", "MCP servers", "Computers", "Agent and account"]) {
      await userEvent.click(canvas.getByRole("button", { name }));
      await expect(canvas.getByRole("heading", { level: 1, name })).toBeVisible();
    }
  },
};

type Step = "welcome" | "agents" | "home" | "session";

function FirstRunFlow() {
  const [step, setStep] = useState<Step>("welcome");
  const [prompt, setPrompt] = useState("");
  if (step === "welcome") {
    return (
      <div className={styles.screen}>
        <Welcome onGetStarted={() => setStep("agents")} />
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
          onBack={() => setStep("welcome")}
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

/** From the first screen to the first session, to click through: Welcome, Your agents, Home, and work. */
export const FirstRun: Story = {
  render: () => <FirstRunFlow />,
};

/** The same, gone through to its end. */
export const FirstRunToTheEnd: Story = {
  render: () => <FirstRunFlow />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Get started" }));
    await expect(canvas.getByRole("heading", { level: 1, name: "Your agents" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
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
