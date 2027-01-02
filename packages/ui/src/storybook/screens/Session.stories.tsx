import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { ChangedFiles } from "../../components/ChangedFiles/index.ts";
import { AgentStatus } from "../../components/AgentStatus/index.ts";
import { AgentMark } from "../../components/AgentPicker/index.ts";
import { Avatar } from "../../components/Avatar/index.ts";
import { Badge } from "../../components/Badge/index.ts";
import { Button } from "../../components/Button/index.ts";
import { CatchUpSummary } from "../../components/CatchUpSummary/index.ts";
import { CheckpointMarker } from "../../components/CheckpointMarker/index.ts";
import { CommentSent, CommentThread } from "../../components/CommentThread/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalCommand,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalReason,
  HeldApprovalReceipt,
  HeldApprovalTitle,
} from "../../components/HeldApproval/index.ts";
import { Icon } from "../../components/Icon/index.ts";
import { AddPerson, PullRequest, TrustRisky, Worklog } from "../../components/Icon/icons.ts";
import { Markdown } from "../../components/Markdown/index.ts";
import { Marker, MarkerContent, MarkerIcon } from "../../components/Marker/index.ts";
import {
  Mention,
  Message,
  MessageAvatar,
  MessageBody,
  MessageHeader,
  MessageMeta,
  MessageName,
} from "../../components/Message/index.ts";
import { Plan } from "../../components/Plan/index.ts";
import { PromptComposerQueue } from "../../components/PromptComposer/index.ts";
import {
  OpenPullRequest,
  ReviewSummary,
  SummaryApproval,
  SummaryLine,
} from "../../components/ReviewSummary/index.ts";
import { RollbackConfirm } from "../../components/RollbackConfirm/index.ts";
import { ShareDialog, SharePanel } from "../../components/SharePanel/index.ts";
import { Steps, TimelineStep, Turn, TurnSummary } from "../../components/TimelineStep/index.ts";
import {
  JONAS,
  MAYA,
  NOOR,
  SAM,
  diffCount,
  files,
  firstTurn,
  liveRun,
  passedRun,
  plan,
  projects,
  sharedWithMe,
} from "./data.tsx";
import { ReviewPill } from "../../components/Review/index.ts";
import { SessionScreen, type Person, type SessionScreenProps } from "./SessionScreen.tsx";
import styles from "./screens.module.css";

const meta = {
  title: "Screens/Session",
  component: SessionScreen,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "One session, whole, at each of its moments. These are only in Storybook: they are put together from the package's own components with made-up words, to see how the components sit together.",
      },
    },
  },
  globals: { viewport: { value: "wide", isRotated: false } },
} satisfies Meta<typeof SessionScreen>;

export default meta;
type Story = StoryObj<Partial<SessionScreenProps>>;

/** The viewer's own message, on the right with its time, or its checkpoint when it was a prompt. */
function Mine({ children, meta: beneath }: { children: ReactNode; meta: ReactNode }) {
  return (
    <Message label="You said" align="end">
      <MessageBody>{children}</MessageBody>
      <MessageMeta>{beneath}</MessageMeta>
    </Message>
  );
}

function Theirs({ person, time, children }: { person: Person; time: string; children: ReactNode }) {
  const first = person.name.split(" ")[0];
  return (
    <Message label={`${first} said`}>
      <MessageAvatar>
        <Avatar name={person.name} presence={person.presence} decorative />
      </MessageAvatar>
      <MessageHeader>
        <MessageName>{first}</MessageName>
        <span>{time}</span>
      </MessageHeader>
      <MessageBody>{children}</MessageBody>
    </Message>
  );
}

/** Claude's first turn and its reply. The line opens to the steps. */
function FirstTurn({ open: startOpen = false, mark = true }: { open?: boolean; mark?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <Turn {...(mark ? { mark: <AgentMark name="Claude" owner={SAM} /> } : {})}>
      <TurnSummary expanded={open} onClick={() => setOpen(!open)}>
        Worked 2m 14s · 9 steps · 3 files {diffCount(86, 4)} · 21k tokens
      </TurnSummary>
      <Steps open={open}>
        {firstTurn.steps.map(({ id, ...step }) => (
          <TimelineStep key={id} {...step} />
        ))}
      </Steps>
      <Markdown>
        I added `EmptyCart` and used it on the cart page and in the mini-cart, so both show the same
        empty state. It reuses the basket illustration from the wishlist.
      </Markdown>
      <ChangedFiles
        files={[
          { path: "src/cart/CartPage.tsx", added: 1, removed: 1 },
          { path: "src/cart/EmptyCart.tsx", added: 11, removed: 0, kind: "new" },
          { path: "src/cart/EmptyCart.test.tsx", added: 74, removed: 3 },
        ]}
        tests={{ command: "pnpm test cart", passed: true, durationMs: 9000 }}
      />
    </Turn>
  );
}

const firstPrompt = (onRollBack?: () => void) => (
  <Mine
    meta={
      <CheckpointMarker
        number={1}
        time="10:02"
        before="your prompt"
        {...(onRollBack ? { onRollBack } : {})}
      />
    }
  >
    Build the empty state for the cart page from SHOP-482. Reuse the illustration from the wishlist.
  </Mine>
);

const secondTurn = {
  id: "2",
  checkpoint: 2,
  prompt: "Add tests for both places",
  time: "10:06",
  durationMs: 21_000,
  steps: [
    {
      id: "t1",
      kind: "read" as const,
      verb: "Read",
      target: "src/cart/__tests__, vitest.config.ts",
    },
    {
      id: "t2",
      kind: "change" as const,
      verb: "Created",
      target: "src/cart/EmptyCart.test.tsx",
      meta: diffCount(42, 0),
    },
    {
      id: "t3",
      kind: "test" as const,
      verb: "Running",
      target: "pnpm test --filter cart",
      meta: "12s",
      state: "live" as const,
    },
  ],
};

const alone: SessionScreenProps = {
  viewer: SAM,
  hasPlan: true,
  turns: [firstTurn, secondTurn],
  runs: [liveRun],
  composer: { agentState: "working" },
  asking: <Plan items={plan} />,
  events: [
    firstPrompt(() => {}),
    <FirstTurn key="turn" open mark={false} />,
    <Mine
      key="tests"
      meta={<CheckpointMarker number={2} time="10:06" before="your prompt" onRollBack={() => {}} />}
    >
      Add tests for both places.
    </Mine>,
    <Turn key="live">
      <Steps>
        {secondTurn.steps.map(({ id, ...step }) => (
          <TimelineStep key={id} {...step} />
        ))}
      </Steps>
    </Turn>,
    <AgentStatus key="status" agent="Claude" state={{ kind: "working" }} elapsed="12s" />,
  ],
};

/** Working alone, with nothing shared. The panel's tabs are the plan, the changes, every step and the tests. */
export const Alone: Story = {
  render: () => <SessionScreen {...alone} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Share, only you for now" })).toBeVisible();
    await expect(canvas.queryByRole("list", { name: "In this session" })).toBeNull();
    const panel = canvas.getByRole("complementary", { name: "Output" });
    await userEvent.click(within(panel).getByRole("tab", { name: /^Worklog/ }));
    await expect(within(panel).getByText("2 turns · 8 steps")).toBeVisible();
    await userEvent.click(within(panel).getByRole("tab", { name: /^Plan/ }));
    await expect(within(panel).getByText("Run the cart tests")).toBeVisible();
    await userEvent.click(within(panel).getByRole("tab", { name: /^Changes/ }));
  },
};

/**
 * The panel and the sidebar close and open again. The conversation is the same one throughout,
 * the panel comes back as wide as it was left, and the sidebar stays away until it is wanted.
 */
export const PanesClosingAndOpening: Story = {
  render: () => <SessionScreen {...alone} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const conversation = canvas.getByRole("main", { name: "Conversation" });
    const panel = () => canvas.queryByRole("complementary", { name: "Output" });
    canvas.getByRole("separator", { name: "Resize the conversation and the panel" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    const width = Math.round(panel()?.getBoundingClientRect().width ?? 0);

    await userEvent.click(canvas.getByRole("button", { name: "Close workspace" }));
    await waitFor(() => expect(panel()).toBeNull());
    await userEvent.click(canvas.getByRole("button", { name: "Open workspace" }));
    await waitFor(() =>
      expect(Math.abs((panel()?.getBoundingClientRect().width ?? 0) - width)).toBeLessThan(3),
    );

    await userEvent.click(canvas.getByRole("button", { name: /^Hide sidebar/ }));
    await waitFor(() => expect(canvas.queryByRole("navigation", { name: "Sessions" })).toBeNull());
    await expect(canvas.getByRole("main", { name: "Conversation" })).toBe(conversation);
    await userEvent.click(canvas.getByRole("button", { name: /^Show sidebar/ }));
    await waitFor(() => expect(canvas.getByRole("navigation", { name: "Sessions" })).toBeVisible());
  },
};

/** The first prompt has just been sent, and nothing has changed yet. */
export const JustStarted: Story = {
  render: () => (
    <SessionScreen
      viewer={SAM}
      files={[]}
      usage={{ context: 0.02, read: 4200, written: 100, turns: 0 }}
      composer={{ agentState: "working" }}
      events={[
        firstPrompt(),
        <Turn key="live">
          <Steps>
            <TimelineStep kind="read" verb="Reading" target="src/cart" state="live" meta="2s" />
          </Steps>
        </Turn>,
        <AgentStatus key="status" agent="Claude" state={{ kind: "working" }} elapsed="2s" />,
      ]}
    />
  ),
};

const mayasComment = {
  id: "1",
  author: MAYA,
  time: "10:12",
  body: "Secondary style here, and “Browse the shop”. Matches Cart / Empty in Figma.",
};
const commentOnLine8 = (
  <CommentThread
    anchor={{ label: "EmptyCart.tsx line 8", place: "EmptyCart.tsx · line 8" }}
    comments={[mayasComment]}
    sent={<CommentSent state="working">Sam sent this to Claude · working on it</CommentSent>}
  />
);
const withComment = files.map((file) =>
  file.path === "src/cart/EmptyCart.tsx"
    ? {
        ...file,
        commentCount: 1,
        comments: [
          {
            side: "additions" as const,
            lineNumber: 8,
            content: <div className={styles.inDiff}>{commentOnLine8}</div>,
          },
        ],
      }
    : file,
);
const joined = (
  <Marker>
    <MarkerIcon>
      <Icon icon={AddPerson} size={14} />
    </MarkerIcon>
    <MarkerContent>Maya joined from Slack · caught up at 10:11</MarkerContent>
  </Marker>
);
const thirdTurn = {
  id: "3",
  checkpoint: 3,
  prompt: "From Maya’s comment on EmptyCart.tsx line 8",
  time: "10:13",
  durationMs: 4000,
  steps: [
    {
      id: "u1",
      kind: "change" as const,
      verb: "Editing",
      target: "src/cart/EmptyCart.tsx",
      meta: "4s",
      state: "live" as const,
    },
  ],
};
const together: SessionScreenProps = {
  viewer: SAM,
  people: [SAM, MAYA, NOOR],
  agents: [
    { name: "Claude", owner: SAM },
    { name: "Design review", owner: MAYA },
  ],
  sidebar: { inbox: 1 },
  files: withComment,
  turns: [firstTurn, thirdTurn],
  runs: [passedRun],
  comments: { count: 1, content: commentOnLine8 },
  usage: {
    context: 0.44,
    read: 121_000,
    cached: 84_000,
    written: 12_000,
    turns: 3,
    account: "Runs on Sam’s Claude Max plan",
  },
  composer: {
    agentState: "working",
    typing: "Noor is writing",
    queue: (
      <PromptComposerQueue
        items={[{ id: "suite", text: "Then run the whole cart suite" }]}
        onEdit={() => {}}
        onRemove={() => {}}
      />
    ),
  },
  events: [
    <FirstTurn key="turn" />,
    <Mine key="ask" meta="10:09">
      <Mention>@Maya</Mention> does this empty state match the design?
    </Mine>,
    joined,
    <Theirs key="maya" person={MAYA} time="10:12">
      Close. The button should be the secondary style, and say “Browse the shop”. I left a comment
      on the line.
    </Theirs>,
    <Mine
      key="sent"
      meta={<CheckpointMarker number={3} time="10:13" before="your prompt" onRollBack={() => {}} />}
    >
      Make the empty-cart button secondary and change its label, as Maya’s comment says.
    </Mine>,
    <Turn key="live" mark={<AgentMark name="Claude" owner={SAM} />}>
      <Steps>
        <TimelineStep
          kind="change"
          verb="Editing"
          target="src/cart/EmptyCart.tsx"
          meta="4s"
          state="live"
        />
      </Steps>
    </Turn>,
    <AgentStatus key="status" agent="Claude" state={{ kind: "working" }} elapsed="4s" />,
  ],
};

/** With other people: they write and comment, and Sam sends Maya's comment to Claude. */
export const Together: Story = {
  render: () => <SessionScreen {...together} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("list", { name: "In this session" })).toBeVisible();
    await expect(canvas.getByText("Noor is writing")).toBeVisible();
    await expect(
      await canvas.findByRole("region", { name: "Comment thread on EmptyCart.tsx line 8" }),
    ).toBeInTheDocument();
  },
};

function Waiting() {
  const [answered, setAnswered] = useState(false);
  return (
    <SessionScreen
      viewer={SAM}
      people={[SAM, JONAS]}
      sidebar={{
        inbox: answered ? 1 : 2,
        projects: projects(
          answered ? {} : { state: "waiting", note: "Approve push to origin", unread: true },
        ),
      }}
      turns={[firstTurn]}
      runs={[passedRun]}
      composer={{ agentState: "working" }}
      asking={
        answered ? undefined : (
          <HeldApproval>
            <HeldApprovalHeader>
              <HeldApprovalTitle>Waiting for you: push to origin</HeldApprovalTitle>
              <Badge variant="risky">
                <Icon icon={TrustRisky} />
                Risky
              </Badge>
            </HeldApprovalHeader>
            <HeldApprovalBody>
              <HeldApprovalCommand>git push origin feat/empty-cart</HeldApprovalCommand>
              <HeldApprovalReason>
                A push leaves your machine and a checkpoint cannot undo it.
              </HeldApprovalReason>
            </HeldApprovalBody>
            <HeldApprovalFooter>
              <Button onClick={() => setAnswered(true)}>Approve once</Button>
              <Button variant="outline">Refuse</Button>
            </HeldApprovalFooter>
          </HeldApproval>
        )
      }
      events={[
        <FirstTurn key="turn" />,
        <Theirs key="jonas" person={JONAS} time="10:30">
          Could you push this, so CI runs?
        </Theirs>,
        <Mine key="push" meta={<CheckpointMarker number={4} time="10:31" onRollBack={() => {}} />}>
          Commit this and push it.
        </Mine>,
        <Turn key="live" mark={<AgentMark name="Claude" owner={SAM} />}>
          <Steps>
            <TimelineStep kind="command" verb="Ran" target="git status" meta="1s" />
            <TimelineStep
              kind="command"
              verb="Ran"
              target={'git commit -m "Add empty cart state"'}
              meta="1s"
            />
          </Steps>
        </Turn>,
        ...(answered
          ? [
              <HeldApprovalReceipt
                key="receipt"
                outcome="approved"
                decision="You approved"
                action="push to origin"
                time="10:32"
              />,
            ]
          : []),
        <AgentStatus
          key="status"
          agent="Claude"
          state={{ kind: answered ? "working" : "waiting" }}
          elapsed={answered ? "1s" : "40s"}
        />,
      ]}
    />
  );
}

/** Claude needs an answer. The sidebar says so too, and the answer leaves a receipt. */
export const WaitingForYou: Story = {
  render: () => <Waiting />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("group", { name: "Waiting for you: push to origin" }),
    ).toBeVisible();
    await expect(canvas.getByText("Claude is waiting for you")).toBeVisible();
  },
};

/** The same, answered. */
export const Answered: Story = {
  render: () => <Waiting />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Approve once" }));
    await waitFor(() =>
      expect(canvas.queryByRole("group", { name: /^Waiting for you/ })).toBeNull(),
    );
    await expect(canvas.getByText("Claude is working")).toBeVisible();
  },
};

/** The session as its guests have it in their sidebar. */
const samsSession = {
  id: "empty-cart",
  title: "Empty cart state",
  owner: SAM,
  state: "idle" as const,
  time: "now",
};

function Joining() {
  const [dismissed, setDismissed] = useState(false);
  const catchUp = (
    <CatchUpSummary
      reader="Maya"
      covers="10:02 to 10:11"
      goal="An empty state for the cart page and the mini-cart (SHOP-482)."
      soFar="Claude built one empty state and used it in both places. Its tests pass."
      asked={{ by: SAM, words: "does this empty state match the design?" }}
      dismissed={dismissed}
      onDismiss={() => setDismissed(true)}
      onShow={() => setDismissed(false)}
    >
      <Button size="sm">Open the changes</Button>
      <Button variant="outline" size="sm">
        Read from the start
      </Button>
    </CatchUpSummary>
  );
  return (
    <SessionScreen
      viewer={MAYA}
      owner={false}
      people={[SAM, MAYA]}
      sidebar={{ projects: [], shared: [samsSession, ...sharedWithMe] }}
      turns={[firstTurn]}
      runs={[passedRun]}
      facts={[
        { kind: "trust", words: "You can read, write and suggest. Sam directs Claude here." },
      ]}
      events={[
        catchUp,
        <FirstTurn key="turn" />,
        <Theirs key="sam" person={SAM} time="10:09">
          <Mention>@Maya</Mention> does this empty state match the design?
        </Theirs>,
        <AgentStatus key="status" agent="Claude" state={{ kind: "idle" }} />,
      ]}
    />
  );
}

/** Maya's screen as she joins: the same frame, her catch-up first, and no controls for Claude. */
export const JoiningAsAGuest: Story = {
  render: () => <Joining />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Catch-up for you, Maya" }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /^Context/ })).toBeNull();
    await expect(canvas.queryByRole("button", { name: "Mark ready" })).toBeNull();
  },
};

/** The computer with the files is offline: people can still read and write. */
export const ComputerOffline: Story = {
  render: () => (
    <SessionScreen
      {...together}
      viewer={MAYA}
      owner={false}
      sidebar={{ projects: [], shared: [samsSession, ...sharedWithMe] }}
      composer={{}}
      facts={[
        {
          kind: "offline",
          words: "Sam’s MacBook is offline. You can read, write and ask your own agent.",
        },
      ]}
      events={[
        <FirstTurn key="turn" />,
        <Theirs key="sam" person={SAM} time="10:09">
          <Mention>@Maya</Mention> does this empty state match the design?
        </Theirs>,
        <Mine key="maya" meta="10:12">
          Close. The button should be the secondary style, and say “Browse the shop”.
        </Mine>,
        <AgentStatus
          key="status"
          agent="Claude"
          state={{ kind: "paused", until: "Sam’s MacBook is back" }}
        />,
      ]}
    />
  ),
};

function Sharing({ open: startOpen }: { open: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <SessionScreen {...together} onShare={() => setOpen(true)}>
      <ShareDialog open={open} onOpenChange={setOpen} session="Empty cart state">
        <SharePanel
          people={[
            { id: "sam", ...SAM, owner: true, you: true },
            { id: "maya", ...MAYA },
            { id: "noor", ...NOOR },
          ]}
          suggestions={[{ id: "jonas", name: "Jonas Weber", context: "Payments" }]}
          access="team"
          team={{ name: "Storefront", people: 8 }}
          organization="Acme"
          link="https://atelier.example/s/8f2k-empty-cart"
          linkOn
          ownAgents
          onStopSharing={() => setOpen(false)}
        />
      </ShareDialog>
    </SessionScreen>
  );
}

/** Sharing, from the strip. */
export const SharingIt: Story = {
  render: () => <Sharing open={false} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Share, 3 people here" }),
    );
    await waitFor(() =>
      expect(
        within(document.body).getByRole("dialog", { name: "Share “Empty cart state”" }),
      ).toBeVisible(),
    );
  },
};

function RollingBack() {
  const [open, setOpen] = useState(false);
  return (
    <SessionScreen
      {...alone}
      composer={{ agentState: "idle" }}
      runs={[passedRun]}
      asking={undefined}
      events={[
        firstPrompt(() => setOpen(true)),
        <FirstTurn key="turn" mark={false} />,
        <Mine
          key="tests"
          meta={<CheckpointMarker number={2} time="10:06" onRollBack={() => setOpen(true)} />}
        >
          Add tests for both places.
        </Mine>,
        <AgentStatus key="status" agent="Claude" state={{ kind: "done" }} />,
      ]}
    >
      <RollbackConfirm
        open={open}
        checkpoint="#2"
        both={{
          description: "This takes back the tests, from 10:06.",
          goesBack: [
            { kind: "files", text: "1 file goes: EmptyCart.test.tsx, 74 lines" },
            {
              kind: "memory",
              text: "Claude forgets 1 turn: your prompt “Add tests for both places”",
            },
          ],
          stays: [
            { kind: "kept", text: "The steps stay in the thread, marked as rolled back" },
            { kind: "kept", text: "You can undo this: Atelier saves where you are now as #3" },
          ],
        }}
        chat={{
          description: "Claude goes back to 10:06. The code does not change.",
          goesBack: [{ kind: "memory", text: "Claude forgets the last turn" }],
          stays: [{ kind: "files", text: "All the code" }],
        }}
        onKeep={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
      />
    </SessionScreen>
  );
}

/** Rolling back, from a checkpoint in the conversation. */
export const RollingItBack: Story = {
  render: () => <RollingBack />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Roll back to checkpoint 2" }),
    );
    await waitFor(() =>
      expect(
        within(document.body).getByRole("alertdialog", { name: "Roll back to #2?" }),
      ).toBeVisible(),
    );
  },
};

/** Ready for review: the Summary comes first in the panel, with the one action that is left. */
export const ReadyForReview: Story = {
  render: () => (
    <SessionScreen
      {...together}
      ready
      review={
        <ReviewPill
          reviewers={[
            { ...MAYA, verdict: "approved" },
            { ...NOOR, verdict: "out-of-date", since: 1 },
          ]}
        />
      }
      sidebar={{ projects: projects({ state: "done", time: "2m" }) }}
      tab="summary"
      composer={{ agentState: "idle" }}
      summary={{
        id: "summary",
        label: "Summary",
        icon: Worklog,
        content: (
          <ReviewSummary
            writtenAt="10:52"
            covers="checkpoints #1 to #6"
            onRegenerate={() => {}}
            sections={{
              intent:
                "Show an empty state on the cart page and in the mini-cart when there are no items (SHOP-482).",
              decisions:
                "One empty state for both places. Its button is secondary and reads “Browse the shop”, from Maya’s comment on line 8.",
              changed: (
                <p>
                  3 files, 86 lines added and 4 removed. <a href="#changes">Open changes</a>
                </p>
              ),
              tested: (
                <SummaryLine kind="passed">
                  <a href="#tests">pnpm test</a> passed at 10:41 · no files changed since
                </SummaryLine>
              ),
              approvals: (
                <>
                  <SummaryApproval person={MAYA} />
                  <SummaryApproval
                    person={NOOR}
                    upTo="#5"
                    since="1 turn since"
                    onShowSince={() => {}}
                  />
                </>
              ),
            }}
          >
            <OpenPullRequest detail="Pushes feat/empty-cart to origin" />
          </ReviewSummary>
        ),
      }}
      events={[
        <FirstTurn key="turn" />,
        joined,
        <Theirs key="maya" person={MAYA} time="10:48">
          That matches the design now. Approved.
        </Theirs>,
        <Marker key="ready">
          <MarkerIcon>
            <Icon icon={PullRequest} size={14} />
          </MarkerIcon>
          <MarkerContent>Sam marked this ready · 10:52</MarkerContent>
        </Marker>,
        <AgentStatus key="status" agent="Claude" state={{ kind: "done" }} />,
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("article", { name: "Summary" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Open pull request" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Mark ready" })).toBeNull();
  },
};
