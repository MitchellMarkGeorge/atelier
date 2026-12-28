import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "../Button/index.ts";
import { Field, FieldLabel } from "../Field/index.ts";
import { Input } from "../Input/index.ts";
import { Stage } from "../../storybook/layout.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./Dialog.tsx";

const meta = {
  title: "Overlays/Dialog",
  component: Dialog,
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
          'A focused task or a confirmation that must be answered before anything else. A Dialog has a close button, and Esc or a press outside closes it. An Alert Dialog has no close button and only its two actions close it: it is for what cannot be undone. Focus moves to the first field, or to Cancel in an Alert Dialog, is kept inside, and returns to the trigger. The confirming button repeats the verb and the object, never "OK".',
      },
    },
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

function RenameDialog({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <Dialog {...(defaultOpen ? { defaultOpen } : {})}>
      <DialogTrigger render={<Button variant="outline" />}>Rename</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename session</DialogTitle>
        </DialogHeader>
        <Field>
          <FieldLabel>Name</FieldLabel>
          <Input defaultValue="Empty cart state" />
        </Field>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button>Rename</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Focus is in the first field. The confirming action is last. */
export const Open: Story = {
  render: () => <RenameDialog defaultOpen />,
  play: async () => {
    const dialog = await within(document.body).findByRole("dialog", { name: "Rename session" });
    await waitFor(() => expect(within(dialog).getByLabelText("Name")).toHaveFocus());
  },
};

export const WithADescription: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger render={<Button variant="outline" />}>Add key</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add an API key</DialogTitle>
          <DialogDescription>
            The key stays in this computer’s keychain. Atelier never sends it anywhere.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel>Key</FieldLabel>
          <Input placeholder="sk-ant-…" />
        </Field>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button>Add key</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};

/** It opens from its trigger; Esc closes it and focus returns to the trigger. */
export const OpensAndCloses: Story = {
  render: () => <RenameDialog />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Rename" });
    await userEvent.click(trigger);
    await within(document.body).findByRole("dialog", { name: "Rename session" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

function RemoveDialog({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <AlertDialog {...(defaultOpen ? { defaultOpen } : {})}>
      <AlertDialogTrigger render={<Button variant="outline" />}>Remove Jonas</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Jonas from this session?</AlertDialogTitle>
          <AlertDialogDescription>
            Jonas loses access now. His two queued prompts are removed; his comments stay.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive">Remove Jonas</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A question on top of a dialog. It dims that dialog, and is narrower, so the two are told apart. */
export const OnTopOfAnother: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>People in this session</DialogTitle>
          <DialogDescription>Sam, Maya, Noor and Jonas can read and write here.</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel>Add people</FieldLabel>
          <Input placeholder="Name" />
        </Field>
        <DialogFooter>
          <RemoveDialog />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    const page = within(document.body);
    await userEvent.click(await page.findByRole("button", { name: "Remove Jonas" }));
    const ask = await page.findByRole("alertdialog");
    await waitFor(() => expect(ask).toBeVisible());
    // each has its own scrim
    await expect(document.querySelector('[data-slot="alert-dialog-overlay"]')).toBeVisible();
    await userEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(page.queryByRole("alertdialog")).toBeNull());
    await userEvent.click(page.getByRole("button", { name: "Remove Jonas" }));
    await waitFor(() => expect(page.getByRole("alertdialog")).toBeVisible());
  },
};

/** No close button. Focus starts on Cancel, the safe choice. */
export const Alert: Story = {
  render: () => <RemoveDialog defaultOpen />,
  play: async () => {
    const dialog = await within(document.body).findByRole("alertdialog", {
      name: "Remove Jonas from this session?",
    });
    await expect(dialog).toHaveAccessibleDescription(
      "Jonas loses access now. His two queued prompts are removed; his comments stay.",
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus(),
    );
  },
};

/** Only its two actions close an alert dialog. Cancel does, and focus returns to the trigger. */
export const AlertClosesOnCancel: Story = {
  render: () => <RemoveDialog />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Remove Jonas" });
    await userEvent.click(trigger);
    const dialog = await within(document.body).findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(within(document.body).queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
