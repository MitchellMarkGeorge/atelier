import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Fold } from "../Collapsible/index.ts";
import { PromptComposer } from "../PromptComposer/index.ts";
import { FolderNotice, type FolderNoticeKind } from "./FolderNotice.tsx";
import { RunInMyFolder, RunningProcess, type RunningProcessProps } from "./RunningProcess.tsx";

const meta = {
  title: "Thread/RunningProcess",
  component: RunningProcess,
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
          "What a session is running, in the row under the message box: usually a dev server, in the session’s own copy of the project. A project that only runs from the person’s own folder can run there instead: the session’s changes are put in it while the command runs, and taken out again when it stops. The folder is never touched while it has work of its own in it, and one session uses it at a time.",
      },
    },
  },
  args: {
    command: "pnpm dev",
    state: "running",
    address: "localhost:3000",
    elapsed: "6m",
    onOpen: fn(),
    onSeeOutput: fn(),
    onStop: fn(),
    onStart: fn(),
    onRunInFolder: fn(),
  },
  render: (args) => (
    // where it is in the app: at the foot of a pane, so its menu opens upwards
    <div style={{ paddingTop: 260 }}>
      <RunningProcess {...args} />
    </div>
  ),
} satisfies Meta<typeof RunningProcess>;

export default meta;
type Story = StoryObj<typeof meta>;

const openMenu = async (canvasElement: HTMLElement) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: /^pnpm dev/ }));
  return within(await screen.findByRole("menu"));
};

/** Running in the session's own copy. */
export const Running: Story = {
  play: async ({ args, canvasElement }) => {
    const menu = await openMenu(canvasElement);
    await userEvent.click(menu.getByRole("menuitem", { name: "Open localhost:3000" }));
    await expect(args.onOpen).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await openMenu(canvasElement);
  },
};

/** Running in the person's own folder: stopping puts the folder back, and says so. */
export const InMyFolder: Story = {
  args: { folder: "~/code/storefront" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "pnpm dev · in your folder" }),
    ).toBeVisible();
    const menu = await openMenu(canvasElement);
    await expect(
      menu.getByRole("menuitem", { name: "Stop, and put my folder back" }),
    ).toBeInTheDocument();
  },
};

const at = (state: RunningProcessProps["state"]): Story => ({
  render: () => (
    <div style={{ paddingTop: 260 }}>
      <RunningProcess command="pnpm dev" state={state} onRunInFolder={fn()} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
  },
});

/** Not answering yet. */
export const Starting = at("starting");

/** Stopped. It stays, so it can be started again, here or in the person's folder. */
export const Stopped = at("stopped");

/** It ended by itself, badly. */
export const Failed = at("failed");

function DoesNotRun() {
  const [asked, setAsked] = useState(true);
  return (
    <div>
      <Fold open={asked}>
        <RunInMyFolder
          command="pnpm dev"
          why="It looked for ../shared/config, next to your own folder."
          folder="~/code/storefront"
          onRun={() => setAsked(false)}
          onAskAgent={fn()}
          onSeeOutput={fn()}
        />
      </Fold>
      <PromptComposer
        placeholder="Tell Claude what to do"
        below={
          <RunningProcess
            command="pnpm dev"
            state={asked ? "failed" : "starting"}
            {...(asked ? {} : { folder: "~/code/storefront" })}
          />
        }
      />
    </div>
  );
}

/** It does not run in the session's copy: what would happen to the folder is said first. */
export const DoesNotRunHere: Story = {
  render: () => <DoesNotRun />,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("group", {
        name: "pnpm dev does not run in this session’s copy",
      }),
    ).toBeVisible();
  },
};

/** Running it there: the card goes, and the process starts in the folder. */
export const RunningItInMyFolder: Story = {
  render: () => <DoesNotRun />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Run in my folder" }));
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: "Run in my folder" })).toBeNull(),
    );
    await expect(canvas.getByRole("button", { name: "pnpm dev · starting" })).toBeVisible();
  },
};

const notices = (kinds: readonly FolderNoticeKind[]): Story => ({
  render: () => (
    <>
      {kinds.map((notice) => (
        <FolderNotice key={notice.kind} notice={notice} onAction={fn()} />
      ))}
    </>
  ),
});

/** What is in the way of running in the folder, and the folder being made ready. */
export const BeforeItRuns = notices([
  { kind: "has-changes", changes: 3 },
  { kind: "in-use", session: "Fix flaky address test" },
  { kind: "starting", folder: "~/code/storefront", command: "pnpm dev" },
]);

/** After it stopped: back as it was, or the person changed something there meanwhile. */
export const AfterItStopped = notices([
  { kind: "back", branch: "main" },
  { kind: "changed-there", files: 1 },
]);

/** It was cut short, and the folder is not back yet. */
export const CutShort = notices([
  { kind: "left-behind", command: "pnpm dev" },
  { kind: "stuck", branch: "main" },
]);
