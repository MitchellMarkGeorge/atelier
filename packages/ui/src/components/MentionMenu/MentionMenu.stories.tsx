import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar } from "../Avatar/index.ts";
import { Icon } from "../Icon/index.ts";
import { AddPerson, CodeFile, MarkReady, Plan, RollBack, Tests } from "../Icon/icons.ts";
import { PromptComposer } from "../PromptComposer/index.ts";
import type { MentionMenuGroup, MentionMenuItem } from "./MentionMenu.tsx";

const claude: MentionMenuItem = {
  id: "claude",
  label: "Claude",
  note: "Changes the code",
  mark: <AgentMark name="Claude" size="sm" />,
  mention: "Claude",
};
const person = (
  name: string,
  presence: 1 | 2 | 3 | 4,
  note: string,
  hint?: string,
): MentionMenuItem => ({
  id: name,
  label: name,
  note,
  mark: <Avatar name={name} presence={presence} size="sm" decorative />,
  mention: name.split(" ")[0] ?? name,
  ...(hint === undefined ? {} : { hint }),
});
const inviteElse: MentionMenuItem = {
  id: "invite-else",
  label: "Invite someone else",
  note: "Type an email address or GitHub username",
  mark: <Icon icon={AddPerson} />,
  keepsText: true,
};

const has = (query: string) => (item: MentionMenuItem) =>
  item.label.toLowerCase().includes(query.toLowerCase());

/** As the app would answer: who and what matches, in the groups' fixed order. */
function find(query: string): MentionMenuGroup[] {
  if (/^\S+@\S+\.\S+$/.test(query)) {
    return [
      {
        id: "email",
        items: [
          {
            id: query,
            label: `Invite ${query}`,
            note: "Gets a link by email",
            mark: <Icon icon={AddPerson} />,
            mention: query,
          },
        ],
      },
    ];
  }
  const files = ["src/cart/EmptyCart.tsx", "src/cart/MiniCart.tsx"].map((path) => ({
    id: path,
    label: path.split("/").at(-1) ?? path,
    note: path,
    mark: <Icon icon={CodeFile} />,
    mention: path,
  }));
  return [
    { id: "agents", label: "Your agents", items: [claude].filter(has(query)) },
    {
      id: "here",
      label: "In this session",
      items: [person("Noor Haddad", 3, "Away · gets an email")].filter(has(query)),
    },
    {
      id: "known",
      label: "People you have worked with",
      items: [
        person("Jonas Weber", 4, "Not in this session", "Invite"),
        person("Maya Lindqvist", 2, "Not in this session", "Invite"),
      ].filter(has(query)),
    },
    // files only once there is something to look for
    { id: "files", label: "Files", items: query === "" ? [] : files.filter(has(query)) },
    { id: "else", items: query === "" ? [inviteElse] : [] },
  ];
}

const commands: MentionMenuItem[] = [
  { id: "plan", label: "/plan", note: "Plan before editing", mark: <Icon icon={Plan} /> },
  { id: "test", label: "/test", note: "Run the test suite", mark: <Icon icon={Tests} /> },
  { id: "ready", label: "/ready", note: "Mark ready for review", mark: <Icon icon={MarkReady} /> },
  {
    id: "rollback",
    label: "/rollback",
    note: "Choose a checkpoint",
    mark: <Icon icon={RollBack} />,
  },
];

const meta = {
  title: "Thread/MentionMenu",
  component: PromptComposer,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ display: "flex", alignItems: "flex-end", minHeight: 460, maxWidth: 560 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "What `@` and `/` offer while someone types in the composer. `@` brings a person, an agent or a file into the message, and is the quickest way to bring someone new into a session: the message is the invitation. `/`, at the start of a line, runs a command. Arrows move, Enter or Tab picks, and Esc closes it and leaves what was typed. Groups come in a fixed order, and someone else's agent is never offered, because only its owner can ask it.",
      },
    },
  },
  args: {
    placeholder: "Tell Claude what to do, or @ someone",
    agentState: "working",
    onSubmit: fn(),
    onStop: fn(),
    onValueChange: fn(),
    onMenuPick: fn(),
    menus: {
      "@": find,
      "/": (query) => [
        { id: "commands", items: commands.filter((item) => item.label.startsWith(`/${query}`)) },
      ],
    },
  },
} satisfies Meta<typeof PromptComposer>;

export default meta;
type Story = StoryObj<typeof meta>;

const type = async (canvasElement: HTMLElement, text: string) => {
  const field = within(canvasElement).getByRole("textbox");
  await userEvent.click(field);
  await userEvent.keyboard(text);
  return field;
};

/** Open: agents, people here, people you have worked with. */
export const Open: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const field = await type(canvasElement, "@");
    const list = await canvas.findByRole("listbox", { name: "Mention" });
    await expect(field).toHaveAttribute("aria-controls", list.id);
    const row = (name: RegExp) => within(list).getByRole("option", { name });
    await expect(row(/^Claude/)).toHaveAttribute("aria-selected", "true");
    // the arrows move the highlight, and focus stays in the message
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(row(/^Jonas/)).toHaveAttribute("aria-selected", "true");
    await expect(field).toHaveAttribute("aria-activedescendant", row(/^Jonas/).id);
    await expect(field).toHaveFocus();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

/** Typing narrows it. Enter puts the chip in, and does not send. */
export const PickingSomeone: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await type(canvasElement, "@jon");
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(1));
    await userEvent.keyboard("{Enter}");
    await expect(canvas.queryByRole("listbox")).toBeNull();
    await expect(args.onMenuPick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "Jonas Weber" }),
    );
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard("can the bank charge twice?");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("@Jonas can the bank charge twice?");
    await userEvent.keyboard("{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledWith("@Jonas can the bank charge twice?");
  },
};

/** A file, once there is something to look for. */
export const AFile: Story = {
  play: async ({ canvasElement }) => {
    await type(canvasElement, "Look at @mini");
    await expect(
      await within(canvasElement).findByRole("option", { name: /MiniCart/ }),
    ).toBeVisible();
  },
};

/** An address: that person gets a link by email. */
export const AnEmailAddress: Story = {
  play: async ({ canvasElement }) => {
    await type(canvasElement, "@priya@acme.example");
    await expect(
      await within(canvasElement).findByRole("option", { name: /Invite priya@acme.example/ }),
    ).toBeVisible();
  },
};

/** Anyone but the owner looking for someone who is not here. */
export const AskingTheOwner: Story = {
  args: {
    menus: {
      "@": (query) => [
        {
          id: "ask",
          label: "Not in this session",
          items: [
            {
              id: "ask",
              label: `Ask Sam to invite “${query}”`,
              note: "Only Sam can let someone new in",
              mark: <Icon icon={AddPerson} />,
            },
          ],
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await type(canvasElement, "@pri");
    await expect(
      await within(canvasElement).findByRole("option", { name: /Ask Sam to invite “pri”/ }),
    ).toBeVisible();
  },
};

/** `/` at the start of a line. Choosing a command runs it, and takes what was typed away. */
export const Commands: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await type(canvasElement, "/te");
    await userEvent.click(await canvas.findByRole("option", { name: /^\/test/ }));
    await expect(args.onMenuPick).toHaveBeenCalledWith(expect.objectContaining({ id: "test" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("");
    // in the middle of a line it is only a slash
    await userEvent.keyboard("and/or /");
    await expect(canvas.queryByRole("listbox")).toBeNull();
    await userEvent.keyboard("{Backspace>8/}");
    await userEvent.keyboard("/");
    await canvas.findByRole("listbox", { name: "Commands" });
  },
};

/** Esc closes it, leaves what was typed, and does not stop the agent. The next Esc does. */
export const Leaving: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await type(canvasElement, "@ma");
    await canvas.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("listbox")).toBeNull());
    await expect(args.onStop).not.toHaveBeenCalled();
    await expect(args.onValueChange).toHaveBeenLastCalledWith("@ma");
    await userEvent.keyboard("{Escape}");
    await expect(args.onStop).toHaveBeenCalled();
  },
};

/** With nothing that matches there is no menu, and Enter sends. */
export const NothingMatches: Story = {
  play: async ({ args, canvasElement }) => {
    await type(canvasElement, "/usr/bin is missing{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledWith("/usr/bin is missing");
  },
};
