import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { PermissionMenu, type PermissionMenuProps } from "./PermissionMenu.tsx";

function Live(props: PermissionMenuProps) {
  const [mode, setMode] = useState(props.mode);
  return (
    <PermissionMenu
      {...props}
      mode={mode}
      onModeChange={(next) => {
        setMode(next);
        props.onModeChange?.(next);
      }}
    />
  );
}

const meta = {
  title: "Thread/PermissionMenu",
  component: PermissionMenu,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ display: "flex", alignItems: "flex-end", height: 340 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "How much the agent may do before it asks, under the message box. The menu explains each choice, and says what no choice allows. Only the owner has it, because only they direct the agent.",
      },
    },
  },
  args: { mode: "edits", onModeChange: fn() },
  render: (args) => <Live {...args} />,
} satisfies Meta<typeof PermissionMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Before a session starts. */
export const Choosing: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "What the agent may do: Allow edits" }),
    );
    const plan = await screen.findByRole("menuitemradio", { name: /Plan first/ });
    await expect(
      screen.getByRole("menuitemradio", { name: /^Allow edits\s*Commands/ }),
    ).toBeChecked();
    await userEvent.click(plan);
    await expect(args.onModeChange).toHaveBeenCalledWith("plan");
    await expect(canvas.getByRole("button")).toHaveTextContent(/Plan first/);
  },
};

/** While the agent works: when the change begins to count. */
export const WhileItWorks: Story = {
  args: { running: true, mode: "commands" },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    await expect(await screen.findByText(/from the agent’s next action/)).toBeInTheDocument();
  },
};

/** An agent that cannot plan. */
export const FewerModes: Story = {
  args: { modes: ["ask", "edits", "commands"], mode: "ask" },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    await screen.findByRole("menuitemradio", { name: /Ask every time/ });
    await expect(screen.queryByRole("menuitemradio", { name: /Plan first/ })).toBeNull();
  },
};
