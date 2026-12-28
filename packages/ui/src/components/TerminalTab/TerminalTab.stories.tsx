import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Frame } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import {
  TerminalCloseConfirm,
  TerminalTab,
  type TerminalTabHandle,
  type TerminalTabProps,
} from "./TerminalTab.tsx";

const ESC = "\u001B";
const dim = (text: string) => `${ESC}[90m${text}${ESC}[0m`;
const green = (text: string) => `${ESC}[32m${text}${ESC}[0m`;
const red = (text: string) => `${ESC}[31m${text}${ESC}[0m`;
const prompt = dim("empty-cart-state $ ");

const passing = [
  `${prompt}pnpm test cart`,
  "",
  dim("> vitest run cart"),
  "",
  ` ${green("✓")} src/cart/EmptyCart.test.tsx ${dim("(4 tests) 121ms")}`,
  "",
  `${dim("      Tests  ")}${green("4 passed")}${dim(" (4)")}`,
  "",
  prompt,
].join("\r\n");

const failing = [
  `${prompt}pnpm test checkout`,
  `${red("FAIL")} PayButton > shows a retry message`,
  '  Expected: "Trying again"',
  '  Received: "Payment failed"',
].join("\r\n");

/** A sheet as tall as a terminal needs. */
function Shell(props: TerminalTabProps & { selectAll?: boolean }) {
  const { selectAll = false, ...rest } = props;
  const terminal = useRef<TerminalTabHandle>(null);
  useEffect(() => {
    if (!selectAll) return undefined;
    // what was written is drawn a moment later
    const timer = setTimeout(() => terminal.current?.selectAll(), 150);
    return () => clearTimeout(timer);
  }, [selectAll]);
  return (
    <Frame>
      <div style={{ height: 260 }}>
        <TerminalTab ref={terminal} {...rest} />
      </div>
    </Frame>
  );
}

const meta = {
  title: "Shell/TerminalTab",
  component: TerminalTab,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A real terminal for the owner's own commands, as a tab in the panel. It is not where the agent's commands show: those are steps in the conversation (`Terminal`). The shell itself, with no header and no chrome, drawn by `xterm.js` and coloured from the tokens: sixteen terminal colours for each theme, and a program's own colours are held to 4.5:1. The consumer holds the shell, writes what it prints through the ref, and is told what is typed. Selecting text shows Add to prompt and Copy. A command that ends leaves its output and a way to start again. The shell takes every key except Ctrl+`, F6 and the app's ⌘ shortcuts.",
      },
    },
  },
  render: (args) => <Shell {...args} />,
  args: { initialOutput: passing, onData: fn() },
} satisfies Meta<typeof TerminalTab>;

export default meta;
type Story = StoryObj<typeof meta>;

/** In use: the prompt starts with the session's folder name. */
export const InUse: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const shell = canvas.getByRole("group", { name: "Terminal" });
    await waitFor(() => expect(shell).toHaveTextContent("4 passed"));
    // the shell's keys go to the text area xterm keeps for them
    const input = shell.querySelector("textarea");
    if (!input) throw new Error("the terminal has no input");
    await userEvent.type(input, "l");
    await waitFor(() => expect(args.onData).toHaveBeenCalledWith("l"));
  },
};

/** Starting: there is no shell yet. */
export const Starting: Story = {
  args: { state: "starting", initialOutput: "" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent("Starting the shell");
  },
};

/** Selecting text shows Add to prompt and Copy. Adding is the only way the agent sees it. */
export const SelectingText: Story = {
  args: { initialOutput: failing, onAddToPrompt: fn() },
  render: (args) => <Shell {...args} selectAll />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const add = await canvas.findByRole("button", { name: /Add to prompt/ });
    await expect(canvas.getByRole("button", { name: "Copy" })).toBeVisible();
    await userEvent.click(add);
    await expect(args.onAddToPrompt).toHaveBeenCalledWith(expect.stringContaining("Trying again"));
    await waitFor(() => expect(canvas.queryByRole("toolbar")).toBeNull());
  },
};

/** Ended well: the output stays, with a foot and Start again. */
export const Ended: Story = {
  args: { state: "ended", exitCode: 0, onStartAgain: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Ended");
    await userEvent.click(canvas.getByRole("button", { name: "Start again" }));
    await expect(args.onStartAgain).toHaveBeenCalled();
  },
};

/** Ended with an error: an icon and words say so. */
export const EndedWithAnError: Story = {
  args: {
    state: "ended",
    exitCode: 1,
    onStartAgain: fn(),
    initialOutput: `${red("Error:")} listen EADDRINUSE: address already in use`,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
      "Ended with an error (1)",
    );
  },
};

/** Did not start: it says why, and offers another shell. */
export const DidNotStart: Story = {
  args: {
    state: "failed",
    initialOutput: "",
    startError: "fish is not installed on this computer.",
    onUseAnotherShell: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("alert")).toHaveTextContent("fish is not installed");
    await expect(canvas.getByRole("button", { name: "Use another shell" })).toBeVisible();
  },
};

/** Back after a restart: the old output, then a new shell under it. */
export const BackAfterARestart: Story = {
  args: {
    initialOutput: `${failing}\r\n\r\n${dim("Atelier restarted. This is a new shell.")}\r\n${prompt}`,
  },
};

/** Something the agent left running: read only, with Stop as its only action. */
export const LeftRunningByTheAgent: Story = {
  args: {
    readOnly: true,
    onStop: fn(),
    "aria-label": "pnpm dev",
    initialOutput: `${dim("> next dev")}\r\n\r\n  ${green("▲")} Ready on http://localhost:3000`,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
    await expect(args.onStop).toHaveBeenCalled();
  },
};

const sixteen = [
  [30, 31, 32, 33, 34, 35, 36, 37],
  [90, 91, 92, 93, 94, 95, 96, 97],
]
  .map((row) => row.map((code) => `${ESC}[${code}m${code} Atelier${ESC}[0m`).join("  "))
  .join("\r\n");

/** The sixteen terminal colours, each 4.5:1 or better on the sheet in both themes. */
export const Colours: Story = { args: { initialOutput: sixteen } };

function Closing() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Close the tab
      </Button>
      <TerminalCloseConfirm
        open={open}
        command="pnpm dev"
        detail="It is running at localhost:3000."
        onKeepOpen={() => setOpen(false)}
        onStopAndClose={() => setOpen(false)}
      />
    </>
  );
}

/** Closing one that is running asks first. With nothing running it closes at once. */
export const ClosingWhileRunning: Story = {
  render: () => <Closing />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Close the tab" }));
    const dialog = await within(document.body).findByRole("alertdialog", {
      name: "Stop pnpm dev?",
    });
    await expect(dialog).toHaveTextContent(
      "It is running at localhost:3000. Closing the tab stops it.",
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Keep it open" })).toHaveFocus(),
    );
  },
};
