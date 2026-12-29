import { useState, type CSSProperties, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Avatar } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Fold } from "../Collapsible/index.ts";
import { Icon } from "../Icon/index.ts";
import { TrustRisky, TrustRun } from "../Icon/icons.ts";
import { PromptComposer } from "../PromptComposer/index.ts";
import { Textarea } from "../Textarea/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalCommand,
  HeldApprovalFields,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalOption,
  HeldApprovalOptions,
  HeldApprovalOrigin,
  HeldApprovalReason,
  HeldApprovalReceipt,
  HeldApprovalTitle,
} from "./HeldApproval.tsx";

const meta = {
  title: "Thread/HeldApproval",
  component: HeldApproval,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="wide">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Anything the agent needs from a person before it can go on: permission for an action, or an answer to a question. A title with the trust class chip at the right, whose words led here, the exact command or tool input, one sentence on why it is held, and the actions. Normal chrome, the same as the composer it sits on: no tint, no hand icon, no state dot. The Risky chip keeps its colour because it describes the action. No answer never counts as yes.",
      },
    },
  },
} satisfies Meta<typeof HeldApproval>;

export default meta;
type Story = StoryObj<typeof meta>;

const run = (
  <Badge variant="run">
    <Icon icon={TrustRun} />
    Run
  </Badge>
);
const risky = (
  <Badge variant="risky">
    <Icon icon={TrustRisky} />
    Risky
  </Badge>
);

const card = (title: string, chip: ReactNode, body: ReactNode, footer: ReactNode) => (
  <HeldApproval>
    <HeldApprovalHeader>
      <HeldApprovalTitle>{title}</HeldApprovalTitle>
      {chip}
    </HeldApprovalHeader>
    <HeldApprovalBody>{body}</HeldApprovalBody>
    <HeldApprovalFooter>{footer}</HeldApprovalFooter>
  </HeldApproval>
);

/** A command, for the owner working alone. */
export const Command: Story = {
  render: () =>
    card(
      "Claude wants to run a command",
      run,
      <>
        <HeldApprovalCommand>pnpm test --filter cart</HeldApprovalCommand>
        <HeldApprovalReason>
          To check both empty states. This session allows edits without asking; commands ask first.
        </HeldApprovalReason>
      </>,
      <>
        <Button onClick={fn()}>Run once</Button>
        <Button variant="outline">Allow commands in this session</Button>
        <Button variant="ghost">Refuse</Button>
      </>,
    ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("group", { name: "Claude wants to run a command" }),
    ).toHaveAttribute("aria-live", "assertive");
    await expect(canvas.getByText("pnpm test --filter cart")).toBeVisible();
  },
};

const fromJonas = (
  <HeldApprovalOrigin>
    <Avatar name="Jonas Weber" presence={4} size="sm" decorative />
    From Jonas’s prompt “push this so CI runs”
  </HeldApprovalOrigin>
);

/** A risky action, as the owner sees it, with whose prompt led to it. */
export const RiskyForOwner: Story = {
  render: () =>
    card(
      "Waiting for you: push to origin",
      risky,
      <>
        {fromJonas}
        <HeldApprovalCommand>git push origin feat/empty-cart</HeldApprovalCommand>
        <HeldApprovalReason>
          A push leaves your machine and a checkpoint cannot undo it.
        </HeldApprovalReason>
      </>,
      <>
        <Button>Approve once</Button>
        <Button variant="outline">Refuse</Button>
        <Button variant="ghost">Always allow for Jonas</Button>
      </>,
    ),
};

/** The same request for everyone else: they can nudge the owner or withdraw their prompt. */
export const ForEveryoneElse: Story = {
  render: () => (
    <HeldApproval announce="polite">
      <HeldApprovalHeader>
        <HeldApprovalTitle>Waiting for Sam: push to origin</HeldApprovalTitle>
        {risky}
      </HeldApprovalHeader>
      <HeldApprovalBody>
        {fromJonas}
        <HeldApprovalCommand>git push origin feat/empty-cart</HeldApprovalCommand>
        <HeldApprovalReason>
          Pushing always waits for the owner. Sam was told at 10:31.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button variant="outline">Nudge Sam</Button>
        <Button variant="ghost">Withdraw my prompt</Button>
      </HeldApprovalFooter>
    </HeldApproval>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("group", { name: /^Waiting for Sam/ }),
    ).toHaveAttribute("aria-live", "polite");
  },
};

/** A question: options as flat rows, each with a number key. */
export const Question: Story = {
  render: () => (
    <HeldApproval>
      <HeldApprovalHeader>
        <HeldApprovalTitle>Claude asks: where should the button go?</HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalOptions defaultValue="shop">
          <HeldApprovalOption
            value="shop"
            number={1}
            description="The start page, with everything in it"
          >
            Back to the shop
          </HeldApprovalOption>
          <HeldApprovalOption value="back" number={2} description="Uses the browser’s history">
            Back to the last page
          </HeldApprovalOption>
          <HeldApprovalOption value="other" number={3} description="Write it in your own words">
            Something else
          </HeldApprovalOption>
        </HeldApprovalOptions>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button>Send answer</Button>
        <Button variant="ghost">Let it decide</Button>
      </HeldApprovalFooter>
    </HeldApproval>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("radiogroup", {
      name: "Claude asks: where should the button go?",
    });
    await expect(within(group).getAllByRole("radio")).toHaveLength(3);
    await userEvent.tab();
    await userEvent.keyboard("2");
    await expect(canvas.getByRole("radio", { name: /^Back to the last page/ })).toBeChecked();
  },
};

/** An MCP tool: what will be sent, and whose account it uses. */
export const McpTool: Story = {
  render: () =>
    card(
      "Claude wants to use Linear",
      undefined,
      <>
        <HeldApprovalFields>
          <dt>Tool</dt>
          <dd>create_comment</dd>
          <dt>Issue</dt>
          <dd>SHOP-482</dd>
          <dt>Comment</dt>
          <dd>The empty state is in review.</dd>
        </HeldApprovalFields>
        <HeldApprovalReason>It will post as you, through your Linear account.</HeldApprovalReason>
      </>,
      <>
        <Button>Allow once</Button>
        <Button variant="ghost">Refuse</Button>
      </>,
    ),
};

/** Leaving the sandbox: it names what stopped the command. */
export const LeavingTheSandbox: Story = {
  render: () =>
    card(
      "Claude wants to run a command outside the sandbox",
      run,
      <>
        <HeldApprovalCommand>pnpm install</HeldApprovalCommand>
        <HeldApprovalReason>
          It needs the network, which the sandbox does not allow.
        </HeldApprovalReason>
      </>,
      <>
        <Button>Allow once</Button>
        <Button variant="ghost">Refuse</Button>
      </>,
    ),
};

/** From a subagent: a line names which one. Only that one waits. */
export const FromSubagent: Story = {
  render: () =>
    card(
      "A subagent wants to run a command",
      run,
      <>
        <HeldApprovalOrigin>From the subagent Check subscriptions</HeldApprovalOrigin>
        <HeldApprovalCommand>pnpm test subscriptions --coverage</HeldApprovalCommand>
        <HeldApprovalReason>To see which lines the tests reach.</HeldApprovalReason>
      </>,
      <>
        <Button>Run once</Button>
        <Button variant="ghost">Refuse</Button>
      </>,
    ),
};

/** Refusing with a reason, which the agent is told. */
export const RefuseWithReason: Story = {
  render: () =>
    card(
      "Waiting for you: push to origin",
      risky,
      <>
        <HeldApprovalCommand>git push origin feat/empty-cart</HeldApprovalCommand>
        <Textarea
          aria-label="Why you are refusing"
          placeholder="Tell Claude why, so it can carry on another way"
        />
      </>,
      <>
        <Button variant="outline">Refuse and send</Button>
        <Button variant="ghost">Back</Button>
      </>,
    ),
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole("textbox", { name: "Why you are refusing" }),
    ).toHaveFocus();
  },
};

/** Kept through a restart, with nothing changed since: the same card, with when it was asked. */
export const KeptThroughRestart: Story = {
  render: () =>
    card(
      "Claude wants to run a command",
      run,
      <>
        <HeldApprovalCommand>pnpm test --filter cart</HeldApprovalCommand>
        <HeldApprovalReason>Asked at 10:04, before Atelier closed.</HeldApprovalReason>
      </>,
      <>
        <Button>Allow once</Button>
        <Button variant="ghost">Refuse</Button>
      </>,
    ),
};

/** A file changed since it was asked: there is no Allow, only a way to ask afresh. */
export const ChangedSinceAsked: Story = {
  render: () =>
    card(
      "Claude wants to run a command",
      run,
      <>
        <HeldApprovalCommand>pnpm test --filter cart</HeldApprovalCommand>
        <HeldApprovalReason>
          Asked at 10:04, before Atelier closed. src/cart/MiniCart.tsx has changed since, so this
          may no longer be what it meant.
        </HeldApprovalReason>
      </>,
      <>
        <Button>Look again</Button>
        <Button variant="ghost">Refuse</Button>
      </>,
    ),
};

/** Not kept: a subagent's request cannot survive a restart. */
export const NotKept: Story = {
  render: () =>
    card(
      "A subagent’s request was lost",
      undefined,
      <HeldApprovalReason>
        The subagent Check subscriptions was asking to run a command when Atelier closed. Its
        request could not be kept.
      </HeldApprovalReason>,
      <Button variant="outline">Start it again</Button>,
    ),
};

/** An answer from anything but the owner's app or browser is refused, and the card says so. */
export const ScriptRefused: Story = {
  render: () =>
    card(
      "Waiting for you: push to origin",
      risky,
      <>
        <HeldApprovalCommand>git push origin feat/empty-cart</HeldApprovalCommand>
        <HeldApprovalReason>An approval from a script was refused.</HeldApprovalReason>
      </>,
      <>
        <Button>Approve once</Button>
        <Button variant="outline">Refuse</Button>
      </>,
    ),
};

/** Decided: the one-line receipt left in the thread. Approved, refused and expired. */
export const Receipts: Story = {
  render: () => (
    <>
      <HeldApprovalReceipt
        outcome="approved"
        decision="Sam approved"
        action="push to origin"
        time="10:32"
      />
      <HeldApprovalReceipt
        outcome="refused"
        decision="Sam refused"
        action="drop table carts_backup"
        time="10:48"
      />
      <HeldApprovalReceipt
        outcome="expired"
        decision="Expired"
        action="pnpm test --filter cart · the turn was stopped"
        time="10:51"
      />
    </>
  ),
};

// as in the conversation's pane, whose foot has this gap
const FOOT = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-2)",
  "--fold-gap": "var(--space-2)",
} as CSSProperties;

function Asking() {
  const [state, setState] = useState<"before" | "asked" | "answered">("before");
  return (
    <>
      {state === "answered" && (
        <HeldApprovalReceipt
          outcome="approved"
          decision="You ran"
          action="pnpm test cart"
          time="10:32"
        />
      )}
      <Button variant="outline" disabled={state === "asked"} onClick={() => setState("asked")}>
        Claude asks
      </Button>
      <div style={FOOT}>
        <Fold open={state === "asked"}>
          {card(
            "Claude wants to run a command",
            run,
            <HeldApprovalCommand>pnpm test cart</HeldApprovalCommand>,
            <Button onClick={() => setState("answered")}>Run once</Button>,
          )}
        </Fold>
        <PromptComposer placeholder="Tell Claude what to do" agentState="working" />
      </div>
    </>
  );
}

/**
 * A request in a `Fold`, coming and going: it rises over the composer, folds away when it is
 * answered, and leaves its line in the thread.
 */
export const ArrivingAndAnswered: Story = {
  render: () => <Asking />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Claude asks" }));
    const request = await canvas.findByRole("group", { name: "Claude wants to run a command" });
    await waitFor(() => expect(request).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Run once" }));
    await waitFor(() => expect(request).not.toBeInTheDocument());
    await expect(canvas.getByText("You ran")).toBeVisible();
  },
};
