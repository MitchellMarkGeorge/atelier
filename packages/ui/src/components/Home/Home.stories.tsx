import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { AgentPicker } from "../AgentPicker/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Add, TrustEdit } from "../Icon/icons.ts";
import { PromptComposer, PromptComposerTray } from "../PromptComposer/index.ts";
import { BranchPicker, ProjectPicker } from "../RepoPicker/index.ts";
import { StartNotice } from "../StartNotice/index.ts";
import { TopBar, TopBarSpacer } from "../TopBar/index.ts";
import { Home } from "./Home.tsx";

const onSubmit = fn();

const meta = {
  title: "Onboarding/Home",
  component: Home,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Where a session starts: one message box, centred, with nothing above it but Atelier's mark and a short heading. The box sits on a tray with the project and branch pickers. At most one `StartNotice` sits under it. No suggestions, tips or session cards: the emptiness is the point.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ height: 640, padding: 8, background: "var(--sidebar)" }}>
        <Story />
      </div>
    ),
  ],
  args: {
    heading: "Start with what you want made",
    header: (
      <TopBar hairline={false} aria-label="Home">
        <TopBarSpacer />
      </TopBar>
    ),
    children: (
      <PromptComposerTray
        where={
          <>
            <ProjectPicker
              projects={[{ id: "storefront", name: "acme/storefront", path: "~/code/storefront" }]}
              project="storefront"
            />
            <BranchPicker value={{ kind: "new", branch: "main" }} branches={["main"]} />
          </>
        }
      >
        <PromptComposer
          variant="home"
          placeholder="Describe a change, a bug to fix or a question about the code"
          onSubmit={onSubmit}
          start={
            <>
              <IconButton icon={Add} label="Add a file, a mention or a command" size="sm" />
              <AgentPicker
                agents={[{ id: "claude", name: "Claude", account: "Claude Max" }]}
                agent="claude"
                models={[{ id: "medium", name: "Medium" }]}
                model="medium"
              />
              <Button variant="ghost" size="sm">
                <Icon icon={TrustEdit} />
                Allow edits
              </Button>
            </>
          }
        />
      </PromptComposerTray>
    ),
  },
} satisfies Meta<typeof Home>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Ready to write. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Start with what you want made" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("textbox"));
    await userEvent.keyboard("Build the empty state for the cart page{Enter}");
    await expect(onSubmit).toHaveBeenCalledWith("Build the empty state for the cart page");
  },
};

/** With a fact about the person's own files under the box. Send is not held up by it. */
export const WithANotice: Story = {
  args: {
    notice: (
      <StartNotice
        facts={[
          {
            id: "uncommitted",
            title: "3 uncommitted changes in your folder are not included",
            detail: "This session starts from main, as it is on GitHub.",
            actions: [
              { label: "See them", onPress: fn() },
              { label: "Include them", onPress: fn() },
            ],
          },
        ]}
      />
    ),
  },
};
