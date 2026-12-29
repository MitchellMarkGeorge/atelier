import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import { Button } from "../Button/index.ts";
import {
  BeforeTheyReadIt,
  CheckedSummary,
  NeedsYou,
  SummaryMismatch,
  SummaryProof,
  WhyThisNeedsYou,
  type SummaryClaim,
} from "./CheckedSummary.tsx";

const meta = {
  title: "Review/CheckedSummary",
  component: CheckedSummary,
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
          "The Summary a reviewer can trust. Every line says whether Atelier could check it, and leads to where it comes from: the prompt, the recorded run, the diff. Two marks do most of the work, checked and not checked. Not checked is ordinary, so it is quiet; amber is only for a line the code does not bear out, which the owner sees before anyone is asked. An agent never approves, and nothing here says it did.",
      },
    },
  },
} satisfies Meta<typeof CheckedSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

const run = (
  <SummaryProof
    title="Tested, on this exact code"
    source="From the recorded run, not from Claude’s own word"
    facts={[
      {
        id: "run",
        mark: "checked",
        text: "pnpm test payments · passed · 9s",
        about: "Run at 10:36, at checkpoint #5",
      },
      { id: "same", mark: "checked", text: "No file has changed since that run" },
      {
        id: "lines",
        mark: "unchecked",
        text: "2 changed lines were never run by a test",
        about: "charge.ts 24 · PayButton.tsx 48",
      },
    ]}
  >
    <Button variant="ghost" size="sm">
      Show the 2 lines
    </Button>
    <Button variant="outline" size="sm">
      Open the run
    </Button>
  </SummaryProof>
);

const intent: SummaryClaim = {
  id: "intent",
  mark: "checked",
  text: "Retry temporary card failures before telling the customer. Never retry a declined card.",
  proof: { label: "Prompt #1", onOpen: fn() },
};
const retries: SummaryClaim = {
  id: "retries",
  mark: "checked",
  text: "Two retries, 2.5 seconds in all",
  about: "Sam chose this over a longer wait",
  proof: { label: "10:35", onOpen: fn() },
};
const tested: SummaryClaim = {
  id: "tested",
  mark: "checked",
  text: "pnpm test payments passed on this exact code",
  proof: { label: "See it", content: run },
};
const css: SummaryClaim = {
  id: "css",
  mark: "unchecked",
  text: "pay.css, 3 lines. Nothing in the session says why",
  proof: { label: "Show", onOpen: fn() },
};
const sections = {
  intent: [intent],
  decisions: [
    retries,
    {
      id: "count",
      mark: "checked",
      text: "Count retries on each order",
      about: "Noor asked, for support",
      proof: { label: "Prompt #3", onOpen: fn() },
    },
    {
      id: "vary",
      mark: "checked",
      text: "Delays vary by up to 20%",
      about: "Claude chose this",
      proof: { label: "Prompt #4", onOpen: fn() },
    },
  ],
  tested: [
    tested,
    {
      id: "untested",
      mark: "unchecked",
      text: "No test runs charge.ts 24 or PayButton.tsx 48",
      proof: { label: "Show", onOpen: fn() },
    },
  ],
  unexplained: [css],
} satisfies Record<string, SummaryClaim[]>;

const places = [
  {
    id: "key",
    title: "One key is now shared by every attempt",
    why: "What Sam asked about. The bank must treat it as the same charge.",
    where: "retry.ts 6–12",
  },
  {
    id: "column",
    title: "A migration adds a column to every order",
    why: "It runs on a large table, and it cannot be taken back once merged.",
    where: "0042_add_retry_count.sql",
  },
];
const asked = {
  by: "Sam Okafor",
  presence: 1 as const,
  note: "Can we ever charge someone twice? That is the part I am least sure of.",
  time: "10:41",
};

/** As a reviewer opens it: what needs them, then every line and whether it was checked. */
export const ForAReviewer: Story = {
  args: { sections },
  render: () => (
    <>
      <NeedsYou
        asked={asked}
        places={places}
        files={7}
        onOpen={fn()}
        onStart={fn()}
        onReadAll={fn()}
      />
      <CheckedSummary
        sections={sections}
        checkedFirst={{
          text: "6 found, 5 fixed, 1 answered by Sam",
          agent: { name: "Claude" },
          onShow: fn(),
        }}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("group", { name: "Two places need you" })).toBeVisible();
    await expect(
      within(canvas.getByRole("list", { name: "Not explained" })).getByRole("listitem"),
    ).toHaveTextContent(/^Not checked: pay.css/);
  },
};

/** A mark opens to what it rests on: the recorded run, not the agent's word. */
export const OpeningAProof: Story = {
  args: { sections: { tested: sections.tested } },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^See it/ }));
    const proof = within(await screen.findByRole("dialog"));
    await expect(proof.getByText("No file has changed since that run")).toBeInTheDocument();
  },
};

/** Nothing needs a person. It is still theirs to decide. */
export const NothingStandsOut: Story = {
  args: { sections },
  render: () => <NeedsYou asked={asked} places={[]} files={7} onReadAll={fn()} />,
};

/** For the owner, before anyone reads it: a line the code does not bear out. */
export const ALineDoesNotHold: Story = {
  args: { sections },
  render: () => (
    <BeforeTheyReadIt reader="Jonas" checked={11} wrong={1}>
      <SummaryMismatch
        says="a declined card is never retried"
        code="The code retries one kind: “do not honor” counts as temporary in errors.ts 14, and it is a declined card."
        where="errors.ts 14"
        onOpen={fn()}
        onCorrect={fn()}
        onFix={fn()}
      />
      <CheckedSummary
        sections={{
          intent: [intent],
          decisions: [
            {
              id: "declined",
              mark: "mismatch",
              text: "Stop at once on a declined card.",
              about: "Not what the code does. See above.",
              proof: { label: "Prompt #1", onOpen: fn() },
            },
            retries,
          ],
          tested: [tested],
          unexplained: [css],
        }}
        onEdit={fn()}
      />
    </BeforeTheyReadIt>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("group", {
        name: "The summary says a declined card is never retried",
      }),
    ).toBeVisible();
  },
};

/** What each mark means, and what is said when something moved or is missing. */
export const EachMark: Story = {
  args: {
    sections: {
      decisions: [
        {
          id: "a",
          mark: "unchecked",
          text: "Shoppers will not notice the delay",
          about: "Claude says so. Nothing in the session shows it.",
        },
        {
          id: "b",
          mark: "mismatch",
          text: "A declined card is never retried",
          about: "The code retries “do not honor”, errors.ts 14. Sam knows.",
          proof: { label: "Show", onOpen: fn() },
        },
        {
          id: "c",
          mark: "unchecked",
          text: "We agreed this with the payments team on Monday",
          about: "Sam added this",
        },
      ],
      tested: [
        {
          id: "d",
          mark: "unchecked",
          text: "Tested at 10:36. 2 files changed since",
          about: "Atelier runs it again when Sam is back",
          outdated: true,
        },
        {
          id: "e",
          mark: "unchecked",
          text: "This project does not record which lines its tests run",
        },
      ],
    },
  },
};

/** In a narrow pane each heading is over its lines. */
export const Narrow: Story = {
  args: { sections },
  render: (args) => (
    <div style={{ width: 340 }}>
      <CheckedSummary {...args} />
    </div>
  ),
};

/** Reading one place at a time, under its lines in Changes. */
export const OnePlace: Story = {
  args: { sections },
  render: () => (
    <WhyThisNeedsYou
      sources={[
        { label: "Prompt #4, the fix", href: "#fix" },
        { label: "The test", href: "#test" },
        { label: "What Sam asked", href: "#asked" },
      ]}
      onComment={fn()}
      onNext={fn()}
    >
      Sam asked if anyone could be charged twice. This is the code that decides it. The first pass
      moved the key out of the loop and added a test for a lost answer, which passes.
    </WhyThisNeedsYou>
  ),
};
