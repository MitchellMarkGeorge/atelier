import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Row, Stage } from "../../storybook/layout.tsx";
import { buttonVariants } from "../Button/index.ts";
import { PopoverDescription, PopoverHeader, PopoverTitle } from "../Popover/index.ts";
import { IntegrationChip } from "./IntegrationChip.tsx";

const meta = {
  title: "Context/IntegrationChip",
  component: IntegrationChip,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Something outside Atelier that the session uses: a Linear issue, a Figma frame, a Slack thread, a pull request, an MCP server. Two letters stand for the service, because their logos are not used yet. Pressing it opens a few lines about it, and never leaves the app at once. Not connected and in trouble are in the words as well as the border.",
      },
    },
  },
  args: { service: "linear", identifier: "SHOP-482", label: "Empty cart state" },
} satisfies Meta<typeof IntegrationChip>;

export default meta;
type Story = StoryObj<typeof meta>;

const about = (
  <>
    <PopoverHeader>
      <PopoverTitle>Empty cart state</PopoverTitle>
      <PopoverDescription>SHOP-482 · In progress · Noor</PopoverDescription>
    </PopoverHeader>
    <p style={{ margin: 0 }}>When the cart has no items, show a way back to the shop.</p>
    <a
      href="https://linear.app/acme/issue/SHOP-482"
      className={buttonVariants({ variant: "outline", size: "sm" })}
    >
      Open in Linear
    </a>
  </>
);

/** Linked. A press opens a few lines about it. */
export const Linked: Story = {
  args: { children: about },
  render: (args) => (
    <Stage>
      <IntegrationChip {...args} />
    </Stage>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: /^Linear,\s*SHOP-482\s*Empty cart state$/,
      }),
    );
    await waitFor(() =>
      expect(within(document.body).getByRole("link", { name: "Open in Linear" })).toBeVisible(),
    );
  },
};

const onConnect = fn();

/** The other states: not connected, syncing, and in trouble. The label says what to do. */
export const States: Story = {
  render: () => (
    <Row>
      <IntegrationChip
        service="figma"
        label="Connect Figma"
        status="not-connected"
        onPress={onConnect}
      />
      <IntegrationChip service="slack" label="#storefront" status="syncing" />
      <IntegrationChip service="github" label="Sign in again" status="error" onPress={fn()} />
    </Row>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Connect Figma/ }));
    await expect(onConnect).toHaveBeenCalled();
  },
};

/** Every service, with its state at the right where it has one. */
export const Services: Story = {
  render: () => (
    <Row>
      <IntegrationChip service="linear" identifier="SHOP-482" label="Empty cart state" />
      <IntegrationChip service="figma" label="Cart / Empty" />
      <IntegrationChip service="slack" label="Thread in #storefront" />
      <IntegrationChip
        service="github"
        identifier="#1284"
        label="Empty state"
        state="Open · checks passing"
      />
      <IntegrationChip service="mcp" label="orders-db" state="6 tools" />
    </Row>
  ),
};
