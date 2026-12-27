import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Column } from "../../storybook/layout.tsx";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./Card.tsx";
import styles from "./Card.stories.module.css";

const meta = {
  title: "Layout/Card",
  component: Card,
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
          "Groups related content that stands apart from the thread: a summary, a pull request, a runner. A `card` surface with a 1px ring, `radius-lg` and no shadow, with an optional header and footer divided by hairlines. The thread itself is not made of cards. Never nest a card in a card, and give a card at most one primary action, in its footer.",
      },
    },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Header, body and footer. The one primary action is in the footer. */
export const HeaderBodyFooter: Story = {
  render: () => (
    <Card role="group" aria-labelledby="pull-request-title">
      <CardHeader>
        <CardTitle id="pull-request-title">Pull request</CardTitle>
        <CardAction>
          <Badge variant="outline">Draft</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p>Empty state for the cart page and mini-cart.</p>
        <p className={styles.caption}>3 files · 4 tests</p>
      </CardContent>
      <CardFooter>
        <Button>Open pull request</Button>
        <Button variant="ghost">Copy summary</Button>
      </CardFooter>
    </Card>
  ),
};

export const BodyOnly: Story = {
  render: () => (
    <Card>
      <CardContent>
        <div>
          <p className={styles.name}>Runs on Sam’s MacBook</p>
          <p className={styles.caption}>Code never leaves the runner; only events sync.</p>
        </div>
      </CardContent>
    </Card>
  ),
};

export const WithADescription: Story = {
  render: () => (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <CardDescription>Written by Sam’s agent · 2 min ago</CardDescription>
      </CardHeader>
      <CardContent>
        <p>
          The cart page and the mini-cart now share one empty state, with the basket illustration
          and a button back to the shop.
        </p>
      </CardContent>
    </Card>
  ),
};

/** Inside a card, group with a hairline or a quiet fill, never another card. */
export const GroupingInside: Story = {
  render: () => (
    <Card>
      <CardContent>
        <p className={styles.caption}>The agent wants to run:</p>
        <code className={styles.quiet}>git push origin feat/empty-cart</code>
      </CardContent>
    </Card>
  ),
};
