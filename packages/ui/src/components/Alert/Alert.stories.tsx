import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Info, Problem } from "../Icon/icons.ts";
import { Column } from "../../storybook/layout.tsx";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./Alert.tsx";

const meta = {
  title: "Layout/Alert",
  component: Alert,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="card">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "A message that stays on the page until its cause is gone, beside the thing it is about. An icon, a title, one or two sentences that say what happened and what to do, and at most one action. Anything a person must act on is an alert or a row state, never a toast. The one-line banner above the composer is a different component and arrives with the empty and offline states.",
      },
    },
  },
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Information that changes how to read the page. A lasting state is `role="status"`. */
export const Neutral: Story = {
  render: () => (
    <Alert role="status">
      <Icon icon={Info} />
      <AlertTitle>Prompts run with Sam’s account</AlertTitle>
      <AlertDescription>
        Anyone you invite can queue prompts. You can change this in Share.
      </AlertDescription>
    </Alert>
  ),
};

/** Something to know before going on. */
export const Warning: Story = {
  render: () => (
    <Alert variant="warning">
      <Icon icon={Problem} />
      <AlertTitle>Not undone</AlertTitle>
      <AlertDescription>The push to origin at 10:16.</AlertDescription>
    </Alert>
  ),
};

/** Something failed: what happened, then the next step. In answer to an action it is `role="alert"`. */
export const Destructive: Story = {
  render: () => (
    <Alert variant="destructive" role="alert">
      <Icon icon={Problem} />
      <AlertTitle>Could not open the pull request</AlertTitle>
      <AlertDescription>
        GitHub refused the token. Reconnect GitHub in Settings, then try again.
      </AlertDescription>
    </Alert>
  ),
};

/** One action at most. */
export const WithAnAction: Story = {
  render: () => (
    <Alert variant="destructive" role="alert">
      <Icon icon={Problem} />
      <AlertTitle>Could not open the pull request</AlertTitle>
      <AlertDescription>GitHub refused the token.</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm">
          Reconnect GitHub
        </Button>
      </AlertAction>
    </Alert>
  ),
};

export const TitleOnly: Story = {
  render: () => (
    <Alert role="status">
      <Icon icon={Info} />
      <AlertTitle>This session works in your own folder.</AlertTitle>
    </Alert>
  ),
};
