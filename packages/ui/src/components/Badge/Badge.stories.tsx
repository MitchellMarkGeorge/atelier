import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Branch,
  Failed,
  Ready,
  TrustAsk,
  TrustEdit,
  TrustRisky,
  TrustRun,
  Waiting,
} from "../Icon/icons.ts";
import { Row } from "../../storybook/layout.tsx";
import { Badge, formatCount } from "./Badge.tsx";

const meta = {
  title: "Controls/Badge",
  component: Badge,
  tags: ["autodocs"],
  args: { children: "Draft" },
  parameters: {
    docs: {
      description: {
        component:
          'A short, static label for state, kind or count: one or two words, fully round, 20px tall. It is not clickable. A state badge always pairs its colour with an icon or a word. A badge that changes sits inside a `role="status"` region its parent owns.',
      },
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On `secondary`: kind and count. */
export const Neutral: Story = {
  render: () => (
    <Row>
      <Badge>Draft</Badge>
      <Badge>{formatCount(3)}</Badge>
    </Row>
  ),
};

export const Outline: Story = {
  render: () => (
    <Row>
      <Badge variant="outline" icon={Branch}>
        feat/empty-cart
      </Badge>
      <Badge variant="outline">Owner</Badge>
    </Row>
  ),
};

export const Success: Story = { args: { variant: "success", icon: Ready, children: "Ready" } };

export const Warning: Story = {
  args: { variant: "warning", icon: Waiting, children: "Waits for Sam" },
};

export const Danger: Story = { args: { variant: "danger", icon: Failed, children: "Failed" } };

/** The agent's own state, in the agent's neutral. */
export const Agent: Story = { args: { variant: "agent", children: "Working" } };

/** The four trust classes. Each has its icon and its word. */
export const TrustClasses: Story = {
  render: () => (
    <Row>
      <Badge variant="ask" icon={TrustAsk}>
        Ask
      </Badge>
      <Badge variant="edit" icon={TrustEdit}>
        Edit
      </Badge>
      <Badge variant="run" icon={TrustRun}>
        Run
      </Badge>
      <Badge variant="risky" icon={TrustRisky}>
        Risky
      </Badge>
    </Row>
  ),
};

/** Above 99 a count reads "99+". */
export const Count: Story = {
  render: () => (
    <Row>
      <Badge>{formatCount(7)}</Badge>
      <Badge>{formatCount(99)}</Badge>
      <Badge>{formatCount(128)}</Badge>
    </Row>
  ),
};
