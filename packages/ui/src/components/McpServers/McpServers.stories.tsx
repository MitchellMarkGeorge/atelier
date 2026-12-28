import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column, Stage } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalFields,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalReason,
  HeldApprovalTitle,
} from "../HeldApproval/index.ts";
import { Tool } from "../Icon/icons.ts";
import { Field, FieldItem, FieldLabel } from "../Field/index.ts";
import { RadioGroup, RadioGroupItem } from "../RadioGroup/index.ts";
import { SettingsGroup, SettingsLayout, SettingsPage } from "../SettingsLayout/index.ts";
import { Steps, TimelineStep } from "../TimelineStep/index.ts";
import {
  AddMcpServer,
  McpServerList,
  McpToolGroup,
  RunServerConfirm,
  ServerChanged,
  ServerLogo,
  ServerOpensPage,
  ServerQuestion,
  SessionServers,
  type McpServer,
  type McpTool,
} from "./McpServers.tsx";

/** A made-up logo, to show one beside servers that send none. */
const logo = (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#5b5bd6" />
    <path d="M4 11 8 4l4 7z" fill="#fff" />
  </svg>
);

const servers: McpServer[] = [
  { id: "1", name: "Sentry", state: "connecting", detail: "mcp.sentry.example" },
  { id: "2", name: "Linear", logo, state: "connected", detail: "mcp.linear.example · 23 tools" },
  { id: "3", name: "Notes", state: "needs-sign-in", detail: "Signed out on 3 Dec" },
  { id: "4", name: "Calendar", state: "signing-in", detail: "Finish in your browser" },
  {
    id: "5",
    name: "Tickets",
    logo,
    state: "reconnecting",
    progress: "2 of 5",
    detail: "The connection dropped. Trying again by itself",
  },
  { id: "6", name: "orders-db", state: "could-not-start", detail: "DATABASE_URL is not set" },
  {
    id: "7",
    name: "Metrics",
    state: "not-reachable",
    detail: "mcp.metrics.example did not answer",
  },
  {
    id: "8",
    name: "ledger-db",
    state: "not-allowed",
    detail: "The project’s .mcp.json changed its command",
  },
  { id: "9", name: "Playwright", state: "off", detail: "Runs on this computer" },
  { id: "10", name: "Payroll", state: "blocked", detail: "Acme does not allow this server" },
];

const ACTION: Partial<Record<McpServer["state"], string>> = {
  "needs-sign-in": "Sign in",
  "could-not-start": "Show output",
  "not-allowed": "Look at it",
  off: "Turn on",
};
const onAction = fn();
const action = (server: McpServer) => {
  const label = ACTION[server.state];
  return label === undefined ? null : (
    <Button
      variant="outline"
      size="sm"
      aria-label={`${label}, ${server.name}`}
      onClick={() => onAction(server.id)}
    >
      {label}
    </Button>
  );
};

const meta = {
  title: "Settings/McpServers",
  component: McpServerList,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="wide">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Other tools the agent can use: adding them, choosing what each may do, and saying plainly when one does not work. They are always called MCP servers. A server shows its own logo beside its name, or a plug when it sends none, and never on a card where the address or command is what to check. A state is a dot and a word. Every tool starts at Ask first, and nothing runs on the person's computer before they have seen the whole command.",
      },
    },
  },
  args: { "aria-label": "All your projects", servers, onOpen: fn(), action },
} satisfies Meta<typeof McpServerList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every state. A dropped connection tries again by itself before it turns red. */
export const EachState: Story = {
  play: async ({ args, canvasElement }) => {
    const list = within(canvasElement).getByRole("list", { name: "All your projects" });
    await expect(within(list).getAllByRole("listitem")).toHaveLength(10);
    await userEvent.click(within(list).getByRole("button", { name: /^Linear\s*, Connected$/ }));
    await expect(args.onOpen).toHaveBeenCalledWith("2");
    // the row's one button does its own thing and does not open the row
    await userEvent.click(within(list).getByRole("button", { name: "Sign in, Notes" }));
    await expect(onAction).toHaveBeenCalledWith("3");
    await expect(args.onOpen).toHaveBeenCalledTimes(1);
  },
};

/** The page in Settings: grouped by where a server applies. */
export const InSettings: Story = {
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => <Story />],
  render: (args) => (
    <div style={{ width: 900, height: 560 }}>
      <SettingsLayout
        sections={[{ id: "mcp", label: "MCP servers", icon: Tool }]}
        section="mcp"
        onClose={fn()}
      >
        <SettingsPage
          title="MCP servers"
          description="Other tools Claude can use. They also work in Claude Code in your terminal."
        >
          <SettingsGroup
            plain
            heading="All your projects"
            action={<Button size="sm">Add a server</Button>}
          >
            <McpServerList {...args} servers={servers.slice(1, 3)} />
          </SettingsGroup>
          <SettingsGroup plain heading="acme/storefront">
            <McpServerList
              {...args}
              aria-label="acme/storefront"
              servers={servers.filter((server) => server.id === "6" || server.id === "8")}
            />
          </SettingsGroup>
        </SettingsPage>
      </SettingsLayout>
    </div>
  ),
};

const reads: McpTool[] = [
  {
    name: "search_issues",
    description: "Find issues by text, project or date",
    setting: "allowed",
  },
  {
    name: "get_issue_details",
    description: "Read one issue and its stack trace",
    setting: "allowed",
  },
];
const changes: McpTool[] = [
  {
    name: "update_issue",
    description: "Change an issue’s status or who it is assigned to",
    setting: "ask",
  },
  { name: "create_project", description: "Create a new project", setting: "off" },
];

function ToolsPage() {
  const [groups, setGroups] = useState({ reads, changes });
  const group = (key: "reads" | "changes", heading: string) => (
    <McpToolGroup
      heading={heading}
      tools={groups[key]}
      onSettingChange={(name, setting) =>
        setGroups({
          ...groups,
          [key]: groups[key].map((tool) => (tool.name === name ? { ...tool, setting } : tool)),
        })
      }
      onAllChange={(setting) =>
        setGroups({ ...groups, [key]: groups[key].map((tool) => ({ ...tool, setting })) })
      }
    />
  );
  return (
    <>
      {group("reads", "Only read")}
      {group("changes", "Can change things")}
      <p style={{ margin: 0, font: "var(--type-caption)", color: "var(--muted-foreground)" }}>
        Sentry itself says which tools only read. Nothing is allowed until you choose it.
      </p>
    </>
  );
}

/** One server's tools, in two groups, each with one setting for the whole group. */
export const Tools: Story = {
  render: () => <ToolsPage />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("region", { name: "Can change things" });
    await userEvent.click(within(group).getByRole("combobox", { name: "All: Mixed" }));
    const off = await within(document.body).findByRole("option", { name: "Ask first" });
    await userEvent.click(off);
    await expect(within(group).getByRole("combobox", { name: "All: Ask first" })).toBeVisible();
    await expect(
      within(group).getByRole("combobox", { name: "create_project: Ask first" }),
    ).toBeVisible();
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
  },
};

const onAdd = fn();

/** Adding one: an address, a command or a block of settings, and Atelier says which it is. */
export const Adding: Story = {
  render: () => (
    <AddMcpServer
      scopes={[
        { value: "all", label: "All your projects" },
        { value: "storefront", label: "acme/storefront" },
      ]}
      onAdd={onAdd}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const source = canvas.getByRole("textbox", { name: "Address, command or settings" });
    await expect(canvas.getByRole("button", { name: "Add" })).toBeDisabled();
    await userEvent.type(source, "https://mcp.linear.example");
    await expect(canvas.getByText(/^An address/)).toBeVisible();
    await userEvent.clear(source);
    await userEvent.type(source, "npx -y orders-mcp");
    await expect(canvas.getByText(/^A command/)).toBeVisible();
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "orders-db");
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    await expect(onAdd).toHaveBeenCalledWith({
      source: "npx -y orders-mcp",
      kind: "command",
      name: "orders-db",
      scope: "all",
    });
  },
};

/** It could not be added: the field says why. */
export const AddingFailed: Story = {
  render: () => (
    <AddMcpServer
      scopes={[{ value: "all", label: "All your projects" }]}
      error="Nothing answered at this address. Check it, or try again."
    />
  ),
};

/** Before one runs on your computer: the whole command, and anything unusual in it. */
export const BeforeItRuns: Story = {
  render: () => (
    <RunServerConfirm
      command="npx -y @playwright/mcp@latest --browser chromium --headless --output-dir ~/Desktop/shots --viewport-size 1280,720"
      warnings={["It saves to ~/Desktop, outside your project."]}
      onRun={fn()}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("group", { name: "Run this on your computer?" });
    const command = within(card).getByRole("group", { name: "Command" });
    // nothing of it is out of sight at the side
    await expect(command.scrollWidth).toBeLessThanOrEqual(command.clientWidth);
  },
};

/** A project changed one you allowed: it is off until you look. */
export const ChangedByAProject: Story = {
  render: () => (
    <ServerChanged
      name="orders-db"
      file=".mcp.json"
      before="uvx postgres-mcp --read-only"
      now="uvx postgres-mcp --allow-writes"
      onAllow={fn()}
      onKeepOff={fn()}
    />
  ),
};

/** Calls in the thread: a step with the server's logo, and a plug where there is none. */
export const Calls: Story = {
  render: () => (
    <Steps>
      <TimelineStep
        kind="tool"
        mark={<ServerLogo logo={logo} size={14} />}
        verb="Called"
        target="Linear · search_issues"
        meta="2s"
      />
      <TimelineStep
        kind="tool"
        verb="Calling"
        target="Playwright · run_suite"
        meta="2m 10s"
        state="live"
      />
      <TimelineStep kind="tool" verb="Called" target="orders-db · query" meta="saved to a file" />
      <TimelineStep
        kind="tool"
        mark={<ServerLogo logo={logo} size={14} />}
        verb="Called"
        target="Linear · create_comment"
        meta="needs sign-in"
        state="failed"
      />
    </Steps>
  ),
};

/** Asking first: what will be sent is laid out, and it says whose account it uses. */
export const AskingFirst: Story = {
  render: () => (
    <HeldApproval>
      <HeldApprovalHeader>
        <ServerLogo logo={logo} />
        <HeldApprovalTitle>Claude wants to use Linear</HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalFields>
          <dt>Tool</dt>
          <dd>create_comment</dd>
          <dt>Issue</dt>
          <dd>PAY-212</dd>
          <dt>Body</dt>
          <dd>The spike since 2 Dec is declined cards being reported as failures. Retry works.</dd>
        </HeldApprovalFields>
        <HeldApprovalReason>
          It uses your Linear account, so the comment will be from you.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button>Allow once</Button>
        <Button variant="outline">Allow this tool in this session</Button>
        <Button variant="ghost">Refuse</Button>
      </HeldApprovalFooter>
    </HeldApproval>
  ),
};

const onClose = fn();

/** A server asks something: the card is titled with the server, because the answer goes there. */
export const AServerAsks: Story = {
  render: () => (
    <ServerQuestion
      name="Sentry"
      question="More than one project matches. Which should I search?"
      onAnswer={fn()}
      onDecline={fn()}
      onClose={onClose}
    >
      <Field>
        <RadioGroup defaultValue="web" aria-label="Project">
          {["web", "api"].map((project) => (
            <FieldItem key={project}>
              <RadioGroupItem value={project} />
              <FieldLabel>storefront-{project}</FieldLabel>
            </FieldItem>
          ))}
        </RadioGroup>
      </Field>
    </ServerQuestion>
  ),
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("group", { name: "Sentry has a question" });
    await userEvent.click(within(card).getByRole("button", { name: "Close without answering" }));
    await expect(onClose).toHaveBeenCalled();
  },
};

/** A server asks to open a page: the site, the full address, and nothing opened until asked. */
export const AServerOpensAPage: Story = {
  render: () => (
    <ServerOpensPage
      name="Sentry"
      reason="Connect GitHub so I can link commits to errors."
      address="https://sentry.example/extensions/github/setup?state=9f1c"
      onOpen={fn()}
      onDecline={fn()}
      onClose={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("sentry.example")).toBeVisible();
  },
};

const onEnabledChange = fn();
function UnderTheComposer({ children }: { children: ReactNode }) {
  return (
    <Stage>
      <div style={{ paddingTop: 260 }}>{children}</div>
    </Stage>
  );
}

/** Under the composer, only while one needs attention. */
export const InASession: Story = {
  render: () => (
    <UnderTheComposer>
      <SessionServers
        servers={["6", "2", "9"].flatMap((id) => servers.filter((server) => server.id === id))}
        onEnabledChange={onEnabledChange}
      >
        orders-db could not start
      </SessionServers>
    </UnderTheComposer>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "orders-db could not start" }),
    );
    const toggle = await within(document.body).findByRole("switch", {
      name: "Playwright in this session",
    });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(onEnabledChange).toHaveBeenCalledWith("9", true);
  },
};
