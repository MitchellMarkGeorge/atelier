import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { StartNotice, type StartFact } from "./StartNotice.tsx";

const uncommitted: StartFact = {
  id: "uncommitted",
  title: "3 uncommitted changes in your folder are not included",
  detail: "This session starts from main, as it is on GitHub.",
  actions: [
    { label: "See them", name: "See them, 3 uncommitted changes", onPress: fn() },
    { label: "Include them", name: "Include them, 3 uncommitted changes", onPress: fn() },
  ],
};
const ignored: StartFact = {
  id: "ignored",
  title: "Git ignores .env and .env.local, so sessions will not have them",
  detail: "Copy them if the project needs them to run. Atelier read only their names.",
  actions: [
    { label: "Leave out", name: "Leave out .env and .env.local", onPress: fn() },
    { label: "Copy them", name: "Copy them, .env and .env.local", onPress: fn() },
  ],
};

const meta = {
  title: "Onboarding/StartNotice",
  component: StartNotice,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 680 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "One quiet card under the message box on Home, for a fact about the person's own files that they would want to know before they press Send: uncommitted changes, files git ignores, working in their own folder, carrying on with a pull request, or sessions to bring in. Nothing else may use it. It never stands in the way of Send, and goes when it is answered.",
      },
    },
  },
} satisfies Meta<typeof StartNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Uncommitted changes that a separate copy will not have. */
export const UncommittedChanges: Story = {
  args: { facts: [uncommitted] },
  play: async ({ canvasElement }) => {
    const notice = within(canvasElement).getByRole("group", { name: "Before you start" });
    await expect(
      within(notice).getByRole("button", { name: "Include them, 3 uncommitted changes" }),
    ).toBeVisible();
  },
};

/** Two rows, uncommitted changes first. Answering one takes its row away. */
export const TwoRows: Story = {
  args: { facts: [uncommitted, ignored] },
  render: function Answering({ facts: initial }) {
    const [facts, setFacts] = useState(initial);
    const answer = (id: string) => setFacts(facts.filter((fact) => fact.id !== id));
    return (
      <StartNotice
        facts={facts.map((fact) => ({
          ...fact,
          actions: (fact.actions ?? []).map((action) =>
            Object.assign({}, action, { onPress: () => answer(fact.id) }),
          ),
        }))}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Copy them, .env and .env.local" }));
    await expect(canvas.queryByRole("button", { name: /\.env/ })).toBeNull();
    await expect(canvas.getByRole("button", { name: /See them/ })).toBeVisible();
  },
};

/** Files git ignores. Atelier read only their names, and says so. */
export const IgnoredFiles: Story = { args: { facts: [ignored] } };

/** The same in several repositories. */
export const SeveralRepositories: Story = {
  args: {
    facts: [
      {
        id: "ignored",
        title: "Git ignores files in 2 repositories",
        detail: "Copy them if the project needs them to run. Atelier read only their names.",
        actions: [
          { label: "Choose", name: "Choose which ignored files to copy", onPress: fn() },
          { label: "Copy both", name: "Copy both repositories’ ignored files", onPress: fn() },
        ],
      },
    ],
  },
};

/** The changes do not fit the starting branch. */
export const ChangesDoNotFit: Story = {
  args: {
    facts: [
      {
        id: "fit",
        title: "Your 3 changes do not fit on main",
        detail: "They were made on fix/address, and main has moved on since.",
        actions: [{ label: "Start from it", name: "Start from it, fix/address", onPress: fn() }],
      },
    ],
  },
};

/** A file that was chosen before has gone. */
export const ChosenFileGone: Story = {
  args: {
    facts: [
      {
        id: "gone",
        title: ".env.local is no longer in your folder",
        detail: "It was copied into sessions in this project. This one starts without it.",
        actions: [{ label: "Stop copying it", name: "Stop copying it, .env.local", onPress: fn() }],
      },
    ],
  },
};

/** Working in the person's own folder, the first time in a project. */
export const InYourOwnFolder: Story = {
  args: {
    facts: [
      {
        id: "folder",
        title: "Claude will change your own files",
        detail:
          "In ~/code/storefront, on fix/address. The 3 changes you have not committed are there too.",
        actions: [{ label: "Use a separate copy", onPress: fn() }],
      },
    ],
  },
};

/** Carrying on with a pull request: which one the commits go to. */
export const CarryingOnWithAPullRequest: Story = {
  args: {
    facts: [
      {
        id: "pr",
        title: "Claude’s commits go to #471",
        detail: "Retry failed card payments · into main · 3 comments to answer",
        actions: [
          { label: "View on GitHub", name: "View on GitHub, #471", onPress: fn(), quiet: true },
        ],
      },
    ],
  },
};

/** The first time Atelier opens: sessions to bring in. */
export const SessionsToBringIn: Story = {
  args: {
    facts: [
      {
        id: "sessions",
        title: "You have 23 Claude Code sessions on this Mac",
        detail:
          "In 3 folders, from the last 30 days. Read them here, or carry on where you stopped.",
        actions: [
          { label: "Not now", name: "Not now, leave the sessions", onPress: fn() },
          { label: "Choose which", name: "Choose which sessions to bring in", onPress: fn() },
        ],
      },
    ],
  },
};
