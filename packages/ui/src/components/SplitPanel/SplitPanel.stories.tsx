import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { IconButton } from "../Button/index.ts";
import {
  Changes,
  CloseWorkspace,
  Files,
  Maximise,
  OpenInEditor,
  Plan,
  Shrink,
  TerminalView,
  Tests,
  Worklog,
} from "../Icon/icons.ts";
import { Separator } from "../Separator/index.ts";
import { SplitPanel, type PanelTab } from "./SplitPanel.tsx";

function View({ children }: { children: ReactNode }) {
  return (
    <p
      style={{ margin: 0, padding: 16, color: "var(--muted-foreground)", font: "var(--type-body)" }}
    >
      {children}
    </p>
  );
}

const tabs: PanelTab[] = [
  {
    id: "plan",
    label: "Plan",
    icon: Plan,
    count: "2/4",
    countLabel: "2 of 4 done",
    content: <View>The plan.</View>,
  },
  {
    id: "changes",
    label: "Changes",
    icon: Changes,
    count: "3",
    countLabel: "3 files",
    content: <View>What changed.</View>,
  },
  { id: "worklog", label: "Worklog", icon: Worklog, content: <View>What the agent did.</View> },
  {
    id: "tests",
    label: "Tests",
    icon: Tests,
    count: "1",
    countLabel: "1 run",
    content: <View>The test runs.</View>,
  },
  {
    id: "terminal",
    label: "pnpm dev",
    icon: TerminalView,
    content: <View>A terminal.</View>,
    onClose: fn(),
  },
];

const actions = (
  <>
    <IconButton icon={OpenInEditor} label="Open in your editor" size="sm" />
    <IconButton icon={Maximise} label="Expand" size="sm" />
    <IconButton icon={CloseWorkspace} label="Close workspace" size="sm" />
  </>
);

/** The window, which shows between the two panes. */
function Window({ children }: { children: ReactNode }) {
  return <div style={{ height: 520, padding: 8, background: "var(--sidebar)" }}>{children}</div>;
}

const meta = {
  title: "Shell/SplitPanel",
  component: SplitPanel,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The panel: one pane of tabs, or two, one above the other, so Changes can sit over a terminal or Worklog over Tests. Each pane has its own corners, outline and strip, and the window shows in the gap. The gap is a `separator` that drags and moves with the arrow keys; a double-click makes the panes even, and each keeps at least 160px. A tab moves to the other pane from its menu (right-click or Shift+F10) or with ⌥⌘↓ and ⌥⌘↑; the move is announced and focus goes with the tab. The upper strip keeps Open in your editor, Expand and Close workspace; the lower one ends with a ×. Resizing is `react-resizable-panels`. This is a first version: dragging a tab to split or to reorder, and tabs that lose their word when they do not fit, are not built.",
      },
    },
  },
  args: { tabs, actions, onAdd: fn(), onMove: fn(), onCloseSplit: fn() },
  decorators: [
    (Story) => (
      <Window>
        <Story />
      </Window>
    ),
  ],
} satisfies Meta<typeof SplitPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One pane: the panel as it usually is. */
export const OnePane: Story = {
  args: { selected: "changes" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByRole("region", { name: "Panel" });
    await expect(within(panel).getByRole("tab", { name: /Changes\s*, 3 files/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(within(panel).getByRole("tabpanel")).toHaveTextContent("What changed.");
    await expect(canvas.queryByRole("separator")).toBeNull();
  },
};

/** Two panes: Changes with a terminal under it. */
export const Split: Story = {
  args: { selected: "changes", lower: ["tests", "terminal"], lowerSelected: "terminal" },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const upper = canvas.getByRole("region", { name: "Panel" });
    const below = canvas.getByRole("region", { name: "Panel, below" });
    await expect(within(upper).getAllByRole("tab")).toHaveLength(3);
    await expect(within(below).getByRole("tab", { name: "pnpm dev" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // only the upper strip has the panel's own buttons
    await expect(within(below).queryByRole("button", { name: "Expand" })).toBeNull();
    const gap = canvas.getByRole("separator", { name: "Resize the panel’s two panes" });
    await expect(gap).toHaveAttribute("aria-valuenow");
    await userEvent.click(within(below).getByRole("button", { name: "Close the split" }));
    await expect(args.onCloseSplit).toHaveBeenCalled();
  },
};

function Moving() {
  const [lower, setLower] = useState<string[]>([]);
  return (
    <SplitPanel
      tabs={tabs}
      actions={actions}
      lower={lower}
      onMove={(id, to) =>
        setLower(to === "lower" ? [...lower, id] : lower.filter((item) => item !== id))
      }
      onCloseSplit={() => setLower([])}
    />
  );
}

/** ⌥⌘↓ sends a tab below, which is announced, and focus goes with it. ⌥⌘↑ brings it back. */
export const MovingATab: Story = {
  render: () => <Moving />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole("tab", { name: /Tests\s*, 1 run/ }).focus();
    await userEvent.keyboard("{Alt>}{Control>}{ArrowDown}{/Control}{/Alt}");
    const below = await canvas.findByRole("region", { name: "Panel, below" });
    const tests = within(below).getByRole("tab", { name: /Tests\s*, 1 run/ });
    await waitFor(() => expect(tests).toHaveFocus());
    await expect(canvas.getByText("Tests moved below")).toBeInTheDocument();
    // its last tab leaves, so the split closes
    await userEvent.keyboard("{Alt>}{Control>}{ArrowUp}{/Control}{/Alt}");
    await waitFor(() => expect(canvas.queryByRole("region", { name: "Panel, below" })).toBeNull());
    await expect(canvas.getByText("Tests moved up")).toBeInTheDocument();
    // left split for the picture
    canvas.getByRole("tab", { name: "pnpm dev" }).focus();
    await userEvent.keyboard("{Alt>}{Control>}{ArrowDown}{/Control}{/Alt}");
    await canvas.findByRole("region", { name: "Panel, below" });
  },
};

/** A tab's menu: Move below, and Close where the tab can be closed. */
export const TabMenu: Story = {
  args: { selected: "terminal" },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.pointer({
      keys: "[MouseRight]",
      target: canvas.getByRole("tab", { name: "pnpm dev" }),
    });
    const menu = await within(document.body).findByRole("menu");
    await waitFor(() =>
      expect(within(menu).getByRole("menuitem", { name: "Close" })).toBeVisible(),
    );
    await userEvent.click(within(menu).getByRole("menuitem", { name: /Move below/ }));
    await expect(args.onMove).toHaveBeenCalledWith("terminal", "lower");
  },
};

/** Expanded: the session's title and a divider come before the tabs, and Expand is Shrink. */
export const Expanded: Story = {
  args: {
    selected: "changes",
    lead: (
      <>
        <strong style={{ font: "var(--type-title)", padding: "0 4px", whiteSpace: "nowrap" }}>
          Empty cart state
        </strong>
        <Separator
          orientation="vertical"
          style={{ height: 16, alignSelf: "center", margin: "0 8px" }}
        />
      </>
    ),
    actions: (
      <>
        <IconButton icon={OpenInEditor} label="Open in your editor" size="sm" />
        <IconButton icon={Shrink} label="Shrink" size="sm" />
        <IconButton icon={CloseWorkspace} label="Close workspace" size="sm" />
      </>
    ),
  },
};

/** Nothing open: the panel says what it can open. */
export const Empty: Story = {
  args: {
    tabs: [],
    empty: <View>Nothing is open. Files, a terminal and the worklog open from +.</View>,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/Nothing is open/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Open another view" }));
    await expect(args.onAdd).toHaveBeenCalledWith("upper");
  },
};

/** Files is only an example of a seventh tab: every tab shows only when it has something in it. */
export const ManyTabs: Story = {
  args: {
    tabs: [...tabs, { id: "files", label: "Files", icon: Files, content: <View>The files.</View> }],
    lower: ["worklog", "tests"],
  },
};

/** A tab's word can be seen. */
const wide = (tab: HTMLElement) =>
  (tab.querySelector("[data-word]")?.getBoundingClientRect().width ?? 0) > 1;

/**
 * Too narrow for every tab: they lose their word from the right, and keep their icon, count and
 * name. The one that is shown keeps its word. With room again, the words come back.
 */
export const NarrowStrip: Story = {
  render: (args) => (
    <div data-testid="frame" style={{ width: 480, height: 300 }}>
      <SplitPanel {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const frame = canvas.getByTestId("frame");
    const all = canvas.getAllByRole("tab");
    const last = all.at(-1);
    const first = all[0];
    if (!first || !last) throw new Error("there are no tabs");
    await waitFor(() => expect(wide(last)).toBe(false));
    await expect(wide(first)).toBe(true);
    // still named, for anyone who cannot see the icon
    await expect(last).toHaveAccessibleName("pnpm dev");
    const list = canvas.getByRole("tablist");
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth + 1);
    frame.style.width = "900px";
    await waitFor(() => expect(all.every(wide)).toBe(true));
    frame.style.width = "480px";
    await waitFor(() => expect(wide(last)).toBe(false));
  },
};
