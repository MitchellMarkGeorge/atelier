import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Row, Stage } from "../../storybook/layout.tsx";
import {
  AgentMark,
  AgentPicker,
  AgentStack,
  type AgentOption,
  type ModelOption,
} from "./AgentPicker.tsx";

const sam = { name: "Sam Okafor", presence: 1 } as const;
const maya = { name: "Maya Lindqvist", presence: 2 } as const;
const jonas = { name: "Jonas Weber", presence: 4 } as const;
const meta = {
  title: "Conversation/AgentPicker",
  component: AgentPicker,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Stage>
        <Story />
      </Stage>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Chooses the model, and the agent, that answer the next prompt. The trigger sits in the composer bar: the agent's square, its name, the model in `muted-foreground`, a chevron. One menu: the agent's models, then the adapters installed on the runner, each with the state of its account, then \"Manage accounts…\". The choice applies to the next prompt, not the running turn, and the menu says so. The app supplies each maker's mark; without one the square shows two letters, and the agent is always named in full beside it.",
      },
    },
  },
} satisfies Meta<typeof AgentPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const agents: AgentOption[] = [
  { id: "claude", name: "Claude", account: "Claude Max" },
  { id: "codex", name: "Codex", account: "key ending 4Qx7" },
  { id: "antigravity", name: "Antigravity", unavailable: "Not signed in" },
  { id: "aider", name: "Aider", unavailable: "Not installed" },
];

const models: ModelOption[] = [
  { id: "large", name: "Large" },
  { id: "medium", name: "Medium" },
  { id: "small", name: "Small" },
];

const args = {
  agents,
  agent: "claude",
  models,
  model: "medium",
  runner: "Sam’s MacBook",
  onAgentChange: fn(),
  onModelChange: fn(),
  onManageAccounts: fn(),
};

/** Closed, in the composer bar. */
export const Closed: Story = {
  args,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: /^Claude\s*Medium$/ }),
    ).toHaveAttribute("aria-haspopup", "menu");
  },
};

/** Open: the models, then the agents with their accounts. The chosen ones are checked. */
export const Open: Story = {
  args,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    const menu = within(document.body);
    await waitFor(() => expect(menu.getByRole("menu")).toBeVisible());
    await expect(menu.getByRole("menuitemradio", { name: "Medium" })).toBeChecked();
    await expect(menu.getByRole("menuitemradio", { name: /^Claude/ })).toBeChecked();
    await expect(menu.getByText("Model, for the next prompt")).toBeVisible();
  },
};

/** Choosing a model. */
export const ChooseModel: Story = {
  args,
  play: async ({ args: { onModelChange }, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    const menu = within(document.body);
    await userEvent.click(await menu.findByRole("menuitemradio", { name: "Large" }));
    await expect(onModelChange).toHaveBeenCalledWith("large");
  },
};

/** An agent that cannot be chosen stays readable and gives its reason. */
export const Unavailable: Story = {
  args,
  play: async ({ args: { onAgentChange }, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    const menu = within(document.body);
    const row = await menu.findByRole("menuitemradio", { name: /^Antigravity/ });
    await expect(row).toHaveAttribute("aria-disabled", "true");
    await expect(row).toHaveTextContent("Not signed in");
    await userEvent.click(row);
    await expect(onAgentChange).not.toHaveBeenCalled();
  },
};

/** The keyboard opens the menu and moves through it. */
export const Keyboard: Story = {
  args,
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    const menu = within(document.body);
    await waitFor(() => expect(menu.getByRole("menu")).toBeVisible());
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(document.activeElement).toHaveAttribute("role", "menuitemradio"));
    await expect(within(canvasElement).getByRole("button")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};

/** What others see: the same pill without its chevron. Only the owner can change the agent. */
export const Locked: Story = {
  args: { ...args, locked: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
    await expect(canvas.getByText("Claude")).toBeVisible();
  },
};

/** The agent's square: two letters until the app gives it the maker's mark. */
export const Mark: Story = {
  args,
  render: () => (
    <Row>
      <AgentMark name="Claude" />
      <AgentMark name="Codex" />
      <AgentMark name="Claude" size="sm" />
      <AgentMark
        name="Example"
        mark={
          <svg viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="12" r="10" />
          </svg>
        }
      />
    </Row>
  ),
};

/** Whose agent it is, as their picture on the corner, and the outline while it works. */
export const MarkWithOwner: Story = {
  args,
  render: () => (
    <Row>
      <AgentMark name="Claude" owner={sam} />
      <AgentMark name="Design review" owner={maya} />
      <AgentMark name="Claude" owner={sam} working />
      <AgentMark name="Claude" working />
    </Row>
  ),
};

/** The agents in a shared session. A screen reader hears whose each one is. */
export const InASharedSession: Story = {
  args,
  render: () => (
    <AgentStack
      agents={[
        { name: "Claude", owner: sam },
        { name: "Design review", owner: maya },
        { name: "Codex", owner: jonas },
        { name: "Claude", owner: jonas },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("img", { name: "Design review, belongs to Maya Lindqvist" }),
    ).toBeVisible();
    await expect(canvas.getByRole("img", { name: /^and Claude, belongs to Jonas/ })).toBeVisible();
  },
};
