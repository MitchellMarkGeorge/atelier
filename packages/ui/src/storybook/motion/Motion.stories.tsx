import { useId, useState, startTransition, ViewTransition, useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { AgentMark } from "../../components/AgentPicker/index.ts";
import { Avatar } from "../../components/Avatar/index.ts";
import { Button } from "../../components/Button/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalCommand,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalReceipt,
  HeldApprovalTitle,
} from "../../components/HeldApproval/index.ts";
import { Icon } from "../../components/Icon/index.ts";
import { Check, Ready } from "../../components/Icon/icons.ts";
import { Mark } from "../../components/Mark/index.ts";
import { Message, MessageBody } from "../../components/Message/index.ts";
import { Steps, TimelineStep, TurnSummary } from "../../components/TimelineStep/index.ts";
import { Stage, type SceneProps } from "./Stage.tsx";
import styles from "./motion.module.css";

const meta = {
  title: "Motion/Study",
  component: Stage,
  parameters: {
    docs: {
      description: {
        component:
          "What could move, each beside the same thing without it. The rule they are judged by is the design system’s own: still unless something is happening. A motion is kept when it shows where something went or that the agent is at work, and left out when it only decorates. These are only in Storybook, and nothing here is in the components yet.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Play" }));
    await waitFor(() => expect(canvasElement.querySelector("[data-done]")).not.toBeNull(), {
      timeout: 9000,
    });
    // the last step's own motion
    await new Promise((resolve) => setTimeout(resolve, 500));
  },
} satisfies Meta<typeof Stage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** In the specs, and not built yet: the one motion that loops. */
export const AgentAtWork: Story = {
  args: {
    steps: 2,
    every: 2400,
    verdict: "Use it",
    made: "CSS",
    why: "The outline around the agent’s square turns a quarter and breathes once every 1.6 seconds while it works. It is the only thing in the app that loops. The words beside it say the same, so nothing depends on it.",
    scene: ({ step, moving }) => {
      const working = step < 2;
      return (
        <div className={styles.row}>
          <span
            className={working ? styles.working : undefined}
            data-moving={moving || undefined}
            style={working ? undefined : { margin: 4 }}
          >
            <AgentMark name="Claude" />
          </span>
          <span className={styles.status}>
            {working ? "Claude is working · 4s" : "Claude is done"}
          </span>
        </div>
      );
    },
  },
};

function Prompt({ step, moving }: SceneProps) {
  const text = "Make the empty-cart button secondary.";
  return (
    <div className={styles.thread}>
      <Message label="Earlier, you said" align="end">
        <MessageBody>Build the empty state for the cart page.</MessageBody>
      </Message>
      {step >= 2 && (
        <m.div initial={moving ? { opacity: 0, y: 48 } : false} animate={{ opacity: 1, y: 0 }}>
          <Message label="You said" align="end">
            <MessageBody>{text}</MessageBody>
          </Message>
        </m.div>
      )}
      <div className={styles.box}>
        <span className={step === 1 ? styles.typed : undefined}>
          {step === 1 ? text : "Tell Claude what to do"}
        </span>
      </div>
    </div>
  );
}

/** A prompt leaves the message box and lands in the thread. */
export const SendingAPrompt: Story = {
  args: {
    steps: 2,
    verdict: "Use it",
    made: "CSS is enough: it only arrives",
    why: "The message rises out of the box it was typed in, so it is clear where the words went. Only the sender sees it. What other people and the agent write simply appears, or a busy thread would never stop moving.",
    scene: (props) => <Prompt {...props} />,
  },
};

const STEPS = [
  { kind: "read", verb: "Read", target: "src/cart/CartPage.tsx", meta: "1s" },
  { kind: "change", verb: "Created", target: "src/cart/EmptyCart.tsx", meta: "+11" },
  { kind: "test", verb: "Tested", target: "pnpm test cart", meta: "9s" },
] as const;

function Turn({ step }: SceneProps) {
  const done = step >= 4;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <TurnSummary expanded={!done}>
        {done ? "Worked 2m 14s · 3 steps · 1 file" : "Working"}
      </TurnSummary>
      <AnimatePresence initial={false}>
        {!done && (
          <m.div key="steps" className={styles.clip} exit={{ height: 0, opacity: 0 }}>
            <Steps>
              <AnimatePresence initial={false}>
                {STEPS.slice(0, step).map((item, index) => (
                  <m.div
                    key={item.target}
                    className={styles.clip}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                  >
                    <TimelineStep {...item} state={index === step - 1 ? "live" : "done"} />
                  </m.div>
                ))}
              </AnimatePresence>
            </Steps>
          </m.div>
        )}
      </AnimatePresence>
      <p style={{ margin: 0, font: "var(--type-body)" }}>
        {done ? "I added EmptyCart and used it on the cart page." : ""}
      </p>
    </div>
  );
}

/** Steps arrive one at a time, and fold into one line when the turn ends. */
export const ATurnFolding: Story = {
  args: {
    steps: 4,
    verdict: "Use it",
    made: "Motion, since the steps leave the page",
    why: "Today the finished steps are gone in one frame and the reply jumps up to take their place. Folding them shows that they are inside the line now. Height only, as the specs ask, and nothing above moves.",
    scene: (props) => <Turn {...props} />,
  },
};

function Request({ step, moving }: SceneProps) {
  return (
    <div className={styles.thread}>
      <Message label="You said" align="end">
        <MessageBody>Check both empty states.</MessageBody>
      </Message>
      {step >= 2 && (
        <m.div initial={moving ? { opacity: 0 } : false} animate={{ opacity: 1 }}>
          <HeldApprovalReceipt
            outcome="approved"
            decision="You ran"
            action="pnpm test cart"
            time="10:32"
          />
        </m.div>
      )}
      <AnimatePresence initial={false}>
        {step === 1 && (
          <m.div
            key="request"
            className={styles.clip}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            <HeldApproval announce="polite">
              <HeldApprovalHeader>
                <HeldApprovalTitle>Claude wants to run a command</HeldApprovalTitle>
              </HeldApprovalHeader>
              <HeldApprovalBody>
                <HeldApprovalCommand>pnpm test cart</HeldApprovalCommand>
              </HeldApprovalBody>
              <HeldApprovalFooter>
                <Button size="sm">Run once</Button>
                <Button size="sm" variant="ghost">
                  Refuse
                </Button>
              </HeldApprovalFooter>
            </HeldApproval>
          </m.div>
        )}
      </AnimatePresence>
      <div className={styles.box}>Tell Claude what to do</div>
    </div>
  );
}

/** A request comes up over the message box, and leaves a line when it is answered. */
export const ARequestArriving: Story = {
  args: {
    steps: 2,
    every: 1600,
    verdict: "Use it",
    made: "Motion, since the request leaves the page",
    why: "This is the one thing that needs the person, so its arrival should be noticed. It also stops a click meant for the message box from landing on Run once: the buttons come up under the pointer in 200 ms and not at once.",
    scene: (props) => <Request {...props} />,
  },
};

function HomeToSession({ step, moving, seconds }: SceneProps) {
  const id = useId().replaceAll(/[^a-zA-Z0-9]/g, "");
  const [started, setStarted] = useState(false);
  useEffect(() => {
    // going back to the start is not part of the scene
    if (moving && step >= 1) startTransition(() => setStarted(true));
    else setStarted(step >= 1);
  }, [step, moving]);
  useEffect(() => {
    // the browser draws it over the page, so its length is set on the page
    if (moving) document.documentElement.style.setProperty("--share", `${seconds(260)}s`);
  }, [moving, seconds]);
  const box = <div className={styles.box}>{started ? "Tell Claude what to do" : "Add a cart"}</div>;
  const named = moving ? <ViewTransition name={`box-${id}`}>{box}</ViewTransition> : box;
  return started ? (
    <div className={styles.thread}>
      <Message label="You said" align="end">
        <MessageBody>Add a cart</MessageBody>
      </Message>
      {named}
    </div>
  ) : (
    <div className={styles.home}>
      <h3>Start with what you want made</h3>
      {named}
    </div>
  );
}

/** From Home into the first session: the message box goes from the middle to the bottom. */
export const HomeIntoASession: Story = {
  args: {
    steps: 1,
    every: 1200,
    verdict: "Use it",
    made: "React’s ViewTransition, with no library",
    why: "It is the same box in both places, and moving it says so: you are still where you were typing. T3 Code does this too. The browser draws it from pictures of before and after, so it costs nothing while it is not running.",
    scene: (props) => <HomeToSession {...props} />,
  },
};

/** The sidebar and the panel open and close. */
export const PanesOpening: Story = {
  args: {
    steps: 4,
    every: 1000,
    verdict: "Use it",
    made: "CSS",
    why: "The specs give panes 200 ms and today they take none. The words inside keep their width, so nothing wraps on the way. Dragging a divider stays immediate.",
    scene: ({ step }) => {
      const rail = step === 1 || step === 2;
      const panel = step === 2 || step === 3;
      return (
        <div className={styles.window}>
          <div className={styles.rail} data-closed={rail || undefined}>
            <ul className={styles.names}>
              <li>New session</li>
              <li>Search</li>
              <li>Empty cart state</li>
            </ul>
          </div>
          <div className={styles.pane}>The conversation</div>
          <div className={styles.panel} data-closed={panel || undefined}>
            <div className={styles.pane}>Changes</div>
          </div>
        </div>
      );
    },
  },
};

const QUEUE = [
  { id: "a", text: "Then run the whole cart suite" },
  { id: "b", text: "Write the test for the mini-cart" },
  { id: "c", text: "Update the changelog" },
];

function Queue({ step }: SceneProps) {
  let items = QUEUE;
  if (step >= 1) items = [QUEUE[1]!, QUEUE[0]!, QUEUE[2]!];
  if (step >= 2) items = items.slice(1);
  if (step >= 3) items = [...items, { id: "d", text: "Open the pull request" }];
  return (
    <ol className={styles.queue}>
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((item, index) => (
          <m.li
            key={item.id}
            layout="position"
            className={styles.queued}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <span>{index + 1}</span>
            <span>{item.text}</span>
          </m.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

/** Queued prompts change places, and the first one leaves when it runs. */
export const TheQueueReordering: Story = {
  args: {
    steps: 3,
    every: 1200,
    verdict: "Use it",
    made: "Motion’s layout: CSS cannot move a row to a new place",
    why: "When two rows swap in one frame it is hard to say which moved. The same would do for sessions in the sidebar when one is pinned or archived.",
    scene: (props) => <Queue {...props} />,
  },
};

/** The way to an agent is found, then joined. */
export const TheAgentConnecting: Story = {
  args: {
    steps: 2,
    every: 1500,
    verdict: "Use it",
    made: "CSS and Motion",
    why: "Setup is the other place besides the welcome where nothing is being read, and this is the moment it works. The dashes flow while Atelier looks, the line is drawn when it finds the agent, and the tick settles.",
    scene: ({ step, moving, seconds }) => (
      <div className={styles.connection}>
        <svg width="260" height="60" viewBox="0 0 260 60" aria-hidden>
          <foreignObject x="0" y="6" width="48" height="48">
            <Mark size={32} />
          </foreignObject>
          {step < 1 && (
            <path className={styles.waiting} data-moving={moving || undefined} d="M52 24H206" />
          )}
          {step >= 1 && (
            <m.path
              d="M52 24H206"
              initial={moving ? { pathLength: 0 } : false}
              animate={{ pathLength: 1 }}
              transition={{ duration: seconds(400) }}
            />
          )}
          <foreignObject x="212" y="12" width="26" height="26">
            <AgentMark name="Claude" />
          </foreignObject>
        </svg>
        <span className={styles.row} style={{ minHeight: 20, color: "var(--success)" }}>
          {step >= 2 && (
            <m.span
              initial={moving ? { opacity: 0, scale: 0.6 } : false}
              animate={{ opacity: 1, scale: 1 }}
              style={{ display: "inline-flex" }}
            >
              <Icon icon={Ready} />
            </m.span>
          )}
          {step >= 2 && "Connected"}
        </span>
      </div>
    ),
  },
};

/** A comment is resolved and folds to its line. */
export const ACommentResolved: Story = {
  args: {
    steps: 1,
    verdict: "Use it",
    made: "Motion, or CSS as in Collapsible",
    why: "Resolving one comment moves every line of code below it. Folding keeps your place in the file, which a jump loses.",
    scene: ({ step }) => (
      <div style={{ display: "flex", flexDirection: "column", font: "var(--type-code-sm)" }}>
        <span>7 + for (const delay of DELAYS) {"{"}</span>
        <div
          style={{
            margin: "8px 0",
            border: "1px solid var(--border)",
            borderRadius: 14,
            font: "var(--type-body)",
            overflow: "hidden",
          }}
        >
          <AnimatePresence initial={false}>
            {step < 1 && (
              <m.div key="open" className={styles.clip} exit={{ height: 0, opacity: 0 }}>
                <div style={{ padding: 12 }}>
                  <div className={styles.row}>
                    <Avatar name="Jonas Weber" presence={4} size="sm" decorative />
                    Jonas
                  </div>
                  <p style={{ margin: "4px 0 0" }}>
                    A new key each time could charge someone twice. Make it once.
                  </p>
                </div>
              </m.div>
            )}
          </AnimatePresence>
          <div className={styles.row} style={{ padding: "6px 12px", background: "var(--muted)" }}>
            <Icon icon={Check} size={14} />
            {step < 1 ? "Resolve" : "Jonas resolved this"}
          </div>
        </div>
        <span>8 + const key = crypto.randomUUID();</span>
        <span>9 + const result = await charge(key);</span>
      </div>
    ),
  },
};

/** A menu grows a little from the button that opened it. */
export const AMenuOpening: Story = {
  args: {
    steps: 3,
    every: 700,
    verdict: "Maybe",
    made: "CSS, on Base UI’s own states",
    why: "Menus fade in today. Starting 3% smaller and 4px nearer the button ties each one to what opened it. It is small, and a menu that is opened fifty times a day should stay close to instant.",
    scene: ({ step }) => {
      const open = step === 1 || step === 3;
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
          <span
            className={styles.tab}
            data-selected=""
            style={{ background: "var(--accent)", borderRadius: 8 }}
          >
            Empty cart state
          </span>
          <div className={styles.menu} data-closed={open ? undefined : ""}>
            <p>Rename</p>
            <p>Copy link</p>
            <p>Archive</p>
          </div>
        </div>
      );
    },
  },
};

const TABS = ["Changes", "Worklog", "Tests"];
function Tabs({ step }: SceneProps) {
  const id = useId();
  const selected = step % TABS.length;
  return (
    <div className={styles.tabs}>
      {TABS.map((tab, index) => (
        <span key={tab} className={styles.tab} data-selected={index === selected || undefined}>
          {index === selected && <m.span layoutId={id} className={styles.pill} />}
          <span>{tab}</span>
        </span>
      ))}
    </div>
  );
}

/** The selected tab's fill slides to the next one. */
export const TabsSliding: Story = {
  args: {
    steps: 3,
    every: 800,
    verdict: "Leave it out",
    made: "Motion’s layoutId",
    why: "It is pleasant once. But what matters is the content under the tabs, which changes at once, and the eye follows the pill instead. Nothing went anywhere, so nothing needs to be shown moving.",
    scene: (props) => <Tabs {...props} />,
  },
};

function Digit({ value, moving }: { value: number; moving: boolean }) {
  return (
    <span className={styles.digit}>
      <AnimatePresence initial={false} mode="popLayout">
        <m.span
          key={value}
          style={{ display: "inline-block" }}
          initial={moving ? { y: "100%" } : false}
          animate={{ y: 0 }}
          {...(moving ? { exit: { y: "-100%" } } : {})}
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

/** Counts roll like an odometer. */
export const NumbersRolling: Story = {
  args: {
    steps: 4,
    every: 500,
    verdict: "Leave it out",
    made: "Motion",
    why: "Line counts, tokens and seconds change all the time while the agent works. Rolling them would put movement in every corner of the window and take it away from the one mark that means work is going on.",
    scene: ({ step, moving }) => (
      <div className={styles.counts}>
        3 files
        <span className={styles.added}>
          +
          {String(82 + step * 7)
            .split("")
            .map((digit, index) => (
              // each place in the number is its own column
              // oxlint-disable-next-line react/no-array-index-key
              <Digit key={index} value={Number(digit)} moving={moving} />
            ))}
        </span>
      </div>
    ),
  },
};
