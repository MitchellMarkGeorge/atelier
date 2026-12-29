import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Close, Key } from "../Icon/icons.ts";
import { Mark } from "../Mark/index.ts";
import styles from "./AgentConnection.module.css";

export interface ConnectionAgent {
  name: string;
  mark?: ReactNode;
}

export interface AgentConnectionProps {
  agent: ConnectionAgent;
  /** the program is on this computer: the agent's side of the line is solid */
  installed: boolean;
  /**
   * `working`: signed in, or its key works, and Atelier's side is solid. `broken`: the sign-in
   * was lost or the key rejected, and the line has a cross. `none`: not there yet
   */
  account: "none" | "working" | "broken";
  /** Atelier is looking for the agent, or waiting for its sign-in: the dashes flow towards it */
  looking?: boolean;
  /** agents that come next, on dashed branches. Two at most */
  next?: readonly ConnectionAgent[];
  className?: string;
}

function sentence({ agent, installed, account }: AgentConnectionProps): string {
  if (account === "broken") return `The connection between Atelier and ${agent.name} is broken.`;
  if (installed && account === "working") return `Atelier and ${agent.name} are connected.`;
  if (installed) return `${agent.name} is on this computer, and has no account yet.`;
  return `${agent.name} is not connected to Atelier yet.`;
}

const KNOT = { none: Key, working: Check, broken: Close } as const;

/**
 * Atelier and the agent, joined by a line that says what the rows beside it say. It is one
 * image whose name is the state in a sentence: nothing is said by the drawing alone. When a
 * side connects while it is on screen, its line is drawn and its tick settles.
 */
export function AgentConnection(props: AgentConnectionProps) {
  const { agent, installed, account, looking = false, next = [], className } = props;
  // what was so when the screen opened is just there
  const [first] = useState({ installed, account });
  return (
    <div
      role="img"
      aria-label={sentence(props)}
      data-slot="agent-connection"
      data-account={account}
      className={cn(styles.connection, className)}
    >
      <svg viewBox="0 0 520 184" className={styles.lines}>
        {next[0] && <path d="M280 92h2q10 0 10-10V38q0-10 10-10h42" />}
        {next[1] && <path d="M280 92h2q10 0 10 10v44q0 10 10 10h42" />}
        {[
          { d: "M188 92h58", on: account === "working" },
          { d: "M276 92h56", on: installed },
        ].map(({ d, on }) => (
          <g key={d} data-on={on || undefined}>
            <path className={styles.way} data-looking={(looking && !on) || undefined} d={d} />
            {/* one long, whatever its length, so it can be drawn from its start */}
            <path className={styles.joined} pathLength={1} d={d} />
          </g>
        ))}
      </svg>
      <span className={styles.app}>
        <Mark size={28} />
      </span>
      <span
        // a new one for each state, so the tick settles when it comes
        key={account}
        className={styles.knot}
        data-new={account !== first.account || undefined}
      >
        <Icon icon={KNOT[account]} size={14} />
      </span>
      <AgentMark
        name={agent.name}
        className={cn(styles.agent, !installed && styles.absent)}
        {...(agent.mark === undefined ? {} : { mark: agent.mark })}
      />
      {installed && (
        <span className={styles.found} data-new={!first.installed || undefined}>
          <Icon icon={Check} size={12} />
        </span>
      )}
      {next.slice(0, 2).map((item, index) => (
        <AgentMark
          key={item.name}
          name={item.name}
          className={cn(styles.next, index === 0 ? styles.up : styles.down)}
          {...(item.mark === undefined ? {} : { mark: item.mark })}
        />
      ))}
    </div>
  );
}
