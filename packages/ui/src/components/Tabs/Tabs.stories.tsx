import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { IconButton } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, Changes, Close, Comments, Plan, Tests, Worklog } from "../Icon/icons.ts";
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from "./Tabs.tsx";
import styles from "./Tabs.stories.module.css";

const meta = {
  title: "Controls/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Switches between views of the same subject: in Atelier, the output pane. A tab is 28px with an icon before its word and a count after it; the selected one sits on `accent` at weight 600, with no underline. Arrow keys move between tabs and select as they go. A count is part of the tab's accessible name.",
      },
    },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** While a turn with a plan runs: Plan shows its progress, and the other tabs their counts. */
export const Default: Story = {
  args: { defaultValue: "changes" },
  render: (args) => (
    <Tabs {...args}>
      <div className={styles.strip}>
        <TabsList aria-label="Workspace">
          <TabsTrigger value="plan">
            <Icon icon={Plan} />
            Plan
            <TabsCount label="2 of 4 done">2/4</TabsCount>
          </TabsTrigger>
          <TabsTrigger value="changes">
            <Icon icon={Changes} />
            Changes
            <TabsCount label="3 files">3</TabsCount>
          </TabsTrigger>
          <TabsTrigger value="worklog">
            <Icon icon={Worklog} />
            Worklog
          </TabsTrigger>
          <TabsTrigger value="tests">
            <Icon icon={Tests} />
            Tests
            <TabsCount label="1 run">1</TabsCount>
          </TabsTrigger>
        </TabsList>
        <IconButton size="sm" icon={Add} label="Open something else" />
        <span className={styles.space} />
        <IconButton size="sm" icon={Close} label="Close workspace" />
      </div>
      <TabsContent value="plan" className={styles.panel}>
        The plan, with two of four steps done.
      </TabsContent>
      <TabsContent value="changes" className={styles.panel}>
        Three changed files.
      </TabsContent>
      <TabsContent value="worklog" className={styles.panel}>
        Every step, turn by turn.
      </TabsContent>
      <TabsContent value="tests" className={styles.panel}>
        One test run.
      </TabsContent>
    </Tabs>
  ),
};

/** Without icons or counts, as a plain set of views. */
export const WordsOnly: Story = {
  args: { defaultValue: "files" },
  render: (args) => (
    <Tabs {...args}>
      <TabsList aria-label="Changes">
        <TabsTrigger value="files">Files</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>
    </Tabs>
  ),
};

/** The ring is on the tab the keyboard is on. Arrow keys move, and select as they go. */
export const Focus: Story = {
  ...Default,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("tab", { name: /^Changes\s*, 3 files$/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    const worklog = canvas.getByRole("tab", { name: "Worklog" });
    await expect(worklog).toHaveFocus();
    await expect(worklog).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(canvas.getByText("Every step, turn by turn.")).toBeVisible());
  },
};

/** A tab that cannot be opened is at 50% and is skipped by the arrow keys. */
export const Disabled: Story = {
  args: { defaultValue: "changes" },
  render: (args) => (
    <Tabs {...args}>
      <TabsList aria-label="Workspace">
        <TabsTrigger value="changes">
          <Icon icon={Changes} />
          Changes
        </TabsTrigger>
        <TabsTrigger value="tests" disabled>
          <Icon icon={Tests} />
          Tests
        </TabsTrigger>
        <TabsTrigger value="comments">
          <Icon icon={Comments} />
          Comments
        </TabsTrigger>
      </TabsList>
    </Tabs>
  ),
};
