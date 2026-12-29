import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { PromptComposer } from "../PromptComposer/index.ts";
import {
  FindingChoice,
  Findings,
  FirstPassBar,
  FirstPassPill,
  NotCheckedFirst,
  type Finding,
  type FirstPassMode,
  type FirstPassState,
} from "./FirstPass.tsx";
import { FirstPassNotice, type FirstPassNoticeKind } from "./FirstPassNotice.tsx";

const checking: FirstPassState = { kind: "checking", read: 5, of: 7, found: 3 };

const meta = {
  title: "Review/FirstPass",
  component: FirstPassBar,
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
          "Before a person is asked, a fresh agent reads the change with no memory of the session, as a new colleague would. It fixes what is clear, each as a change that can be undone, and asks the owner about the rest, so the reviewer’s time goes to what only they can judge. It is private to the owner while it runs, never blocks asking, and never approves, resolves or opens anything. Afterwards everything it found is open to the reviewer, undone and left ones too.",
      },
    },
  },
  args: { state: checking, reviewer: "Jonas", onStop: fn(), onAskNow: fn() },
  render: (args) => (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      <FirstPassBar {...args} />
      <PromptComposer placeholder="Tell Claude what to do" />
    </div>
  ),
} satisfies Meta<typeof FirstPassBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Reading. It can be stopped, and nobody has to wait for it. */
export const Checking: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Ask Jonas now" }));
    await expect(args.onAskNow).toHaveBeenCalled();
  },
};

/** It is done, and one thing is the owner's to decide. */
export const OneForYou: Story = {
  args: { state: { kind: "for-you", found: 6, fixed: 5, yours: 1 } },
};

/** The summary and the code disagree. */
export const SummaryNotTrue: Story = {
  args: { state: { kind: "not-true", lines: 1 } },
};

/** Working alone: there is nobody to ask. */
export const Alone: Story = {
  render: () => <FirstPassBar state={checking} onStop={fn()} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("button")).toHaveLength(1);
  },
};

const found: Finding[] = [
  {
    id: "key",
    title: "A lost answer could charge someone twice",
    state: "fixing",
    about: "Fixing now: one key for all attempts",
    where: "retry.ts 8",
  },
  {
    id: "test",
    title: "No test for a charge whose answer was lost",
    state: "next",
    where: "retry.test.ts",
  },
  {
    id: "same",
    title: "Every failed order retries at the same moment",
    state: "next",
    where: "retry.ts 4",
  },
];

/** What it has found so far, which only the owner sees. */
export const FoundSoFar: Story = {
  render: () => <Findings kind="found" findings={found} onOpen={fn()} />,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: /^Being fixed: A lost answer/ }),
    ).toBeVisible();
  },
};

/** Nothing yet. That is not the same as nothing being wrong, so there is no tick. */
export const NothingSoFar: Story = {
  render: () => <Findings kind="found" findings={[]} progress={{ read: 5, of: 7 }} />,
};

const choice = (onUse = fn()) => (
  <FindingChoice
    title="The checkout page gives up before the last retry"
    where="PayButton.tsx 31"
    options={[
      {
        id: "twice",
        label: "Retry twice, not three times",
        about: "2.5 seconds in all. The page stays as it is.",
      },
      {
        id: "wait",
        label: "Let the page wait 12 seconds",
        about: "All three retries. Someone may leave before the end.",
      },
    ]}
    onUse={onUse}
    onAnswer={fn()}
  >
    The retries can take 10.5 seconds in all. The page stops waiting after 8. Either one can change.
  </FindingChoice>
);
const use = fn();

/** One thing only the owner can decide, and what it fixed. */
export const ForYou: Story = {
  render: () => (
    <>
      {choice(use)}
      <Findings
        kind="fixed"
        onUndoAll={fn()}
        findings={[
          { ...found[0]!, state: "fixed", about: "One key for all attempts" },
          { ...found[1]!, state: "fixed", about: "Test added, and it passes" },
          { ...found[2]!, state: "fixed", about: "Delays now vary by up to 20%" },
        ]}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("radio", { name: /Let the page wait/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Use this" }));
    await expect(use).toHaveBeenCalledWith("wait");
  },
};

/** As the reviewer sees it afterwards: undone and left ones are there too. */
export const EverythingItFound: Story = {
  render: () => (
    <>
      <FirstPassNotice notice={{ kind: "all-listed", findings: 3, reviewer: "Jonas" }} />
      <Findings
        kind="all"
        findings={[
          { ...found[0]!, state: "fixed", about: "One key for all attempts" },
          { ...found[2]!, state: "undone", about: "Sam undid the fix" },
          { ...found[1]!, state: "left", about: "Sam left it for you" },
        ]}
      />
    </>
  ),
};

/** The reviewer can ask for a check when there was none. */
export const NoFirstPass: Story = {
  render: () => <NotCheckedFirst owner="Sam" onAsk={fn()} />,
};

function Pill({ state }: { state: FirstPassState }) {
  const [mode, setMode] = useState<FirstPassMode>("fix");
  return (
    <div>
      <FirstPassPill
        state={state}
        mode={mode}
        onModeChange={setMode}
        reviewer="Jonas"
        onAskNow={fn()}
        onStop={fn()}
        onNever={fn()}
      />
    </div>
  );
}

/** In the strip: what it may do in this session, and how to be without it. */
export const PillWhileChecking: Story = {
  render: () => <Pill state={checking} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^First pass/ }));
    const menu = within(await screen.findByRole("menu"));
    await expect(menu.getByRole("menuitemradio", { name: /Fix what is clear/ })).toBeChecked();
    await userEvent.click(menu.getByRole("menuitemradio", { name: /Only tell me/ }));
    await expect(menu.getByRole("menuitemradio", { name: /Only tell me/ })).toBeChecked();
  },
};

/** In the strip once something waits for the owner. */
export const PillForYou: Story = {
  render: () => <Pill state={{ kind: "for-you", found: 6, fixed: 5, yours: 1 }} />,
};

const notices = (kinds: readonly FirstPassNoticeKind[]): Story => ({
  render: () => (
    <>
      {kinds.map((notice) => (
        <FirstPassNotice key={notice.kind} notice={notice} onAction={fn()} />
      ))}
    </>
  ),
});

/** What can hold it up. Asking is always possible meanwhile. */
export const WhileItChecks = notices([
  { kind: "paused" },
  { kind: "asleep", read: 5, of: 7, reviewer: "Jonas" },
  { kind: "limit", plan: "Claude Max", resets: "14:00", reviewer: "Jonas" },
  { kind: "unfinished" },
]);

/** How it ended. Finding nothing is said as what it is, not as an approval. */
export const AfterItChecked = notices([
  { kind: "nothing-found", files: 7, reviewer: "Jonas" },
  { kind: "taken-back", fixes: 1, test: "retries a lost connection" },
  { kind: "undone", finding: "Delays now vary by up to 20%" },
  { kind: "not-settled", rounds: 2 },
  { kind: "changed-since", files: 3, reviewer: "Jonas" },
]);

/** There was none, or there could be one before a pull request. */
export const WithoutOne = notices([{ kind: "not-checked", owner: "Sam" }, { kind: "offer" }]);
