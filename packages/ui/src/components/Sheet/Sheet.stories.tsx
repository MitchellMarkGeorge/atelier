import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { Field, FieldContent, FieldDescription, FieldLabel } from "../Field/index.ts";
import { Switch } from "../Switch/index.ts";
import { Stage } from "../../storybook/layout.tsx";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./Sheet.tsx";

const meta = {
  title: "Overlays/Sheet",
  component: Sheet,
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
          "A panel that slides over the page from an edge, for content that is too large for a popover and should not replace the page. Below 900px the output pane becomes a right-hand sheet; in a narrow browser the sidebar becomes a left-hand one; session settings open as a sheet so the thread stays visible behind. Esc, the close button and a press on the scrim close it. It is 340px wide, or nine tenths of a small window.",
      },
    },
  },
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof meta>;

function Settings({ side, defaultOpen }: { side?: "left" | "right"; defaultOpen?: boolean }) {
  return (
    <Sheet {...(defaultOpen ? { defaultOpen } : {})}>
      <SheetTrigger render={<Button variant="outline" />}>Session settings</SheetTrigger>
      <SheetContent {...(side ? { side } : {})}>
        <SheetHeader>
          <SheetTitle>Session settings</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel>Pause the agent when I leave</FieldLabel>
              <FieldDescription>Others can still read the session.</FieldDescription>
            </FieldContent>
            <Switch defaultChecked />
          </Field>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel>Let teammates queue prompts</FieldLabel>
              <FieldDescription>Their prompts run with your key.</FieldDescription>
            </FieldContent>
            <Switch />
          </Field>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/** From the right, as the output pane and session settings are. */
export const Right: Story = {
  render: () => <Settings defaultOpen />,
  play: async () => {
    await within(document.body).findByRole("dialog", { name: "Session settings" });
  },
};

/** From the left, as the sidebar is in a narrow browser. */
export const Left: Story = { render: () => <Settings side="left" defaultOpen /> };

export const WithADescription: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger render={<Button variant="outline" />}>Output</SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Output</SheetTitle>
          <SheetDescription>3 files changed · tests passed</SheetDescription>
        </SheetHeader>
        <SheetBody>The changes, the worklog and the tests open here in a narrow window.</SheetBody>
      </SheetContent>
    </Sheet>
  ),
};

/** Esc closes it and focus returns to the trigger. */
export const OpensAndCloses: Story = {
  render: () => <Settings />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Session settings" });
    await userEvent.click(trigger);
    await within(document.body).findByRole("dialog", { name: "Session settings" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
