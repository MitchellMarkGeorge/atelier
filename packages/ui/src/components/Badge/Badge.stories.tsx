import type { Meta, StoryObj } from "@storybook/react-vite";
import { Icon } from "../Icon/index.ts";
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
export const Secondary: Story = {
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
      <Badge variant="outline">
        <Icon icon={Branch} />
        feat/empty-cart
      </Badge>
      <Badge variant="outline">Owner</Badge>
    </Row>
  ),
};

export const Success: Story = {
  render: () => (
    <Badge variant="success">
      <Icon icon={Ready} />
      Ready
    </Badge>
  ),
};

export const Warning: Story = {
  render: () => (
    <Badge variant="warning">
      <Icon icon={Waiting} />
      Waits for Sam
    </Badge>
  ),
};

export const Danger: Story = {
  render: () => (
    <Badge variant="danger">
      <Icon icon={Failed} />
      Failed
    </Badge>
  ),
};

/** The agent's own state, in the agent's neutral. */
export const Agent: Story = { args: { variant: "agent", children: "Working" } };

/** The four trust classes. Each has its icon and its word. */
export const TrustClasses: Story = {
  render: () => (
    <Row>
      <Badge variant="ask">
        <Icon icon={TrustAsk} />
        Ask
      </Badge>
      <Badge variant="edit">
        <Icon icon={TrustEdit} />
        Edit
      </Badge>
      <Badge variant="run">
        <Icon icon={TrustRun} />
        Run
      </Badge>
      <Badge variant="risky">
        <Icon icon={TrustRisky} />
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
