import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { formatTokens } from "../../lib/time.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Compact, Key } from "../Icon/icons.ts";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "../Popover/index.ts";
import { Tooltip, TooltipContent, TooltipTrigger } from "../Tooltip/index.ts";
import styles from "./UsageReadout.module.css";

/** Above this the ring says that the context is nearly full. */
const NEARLY_FULL = 0.8;

export interface UsagePerson {
  name: string;
  presence?: AvatarProps["presence"];
  turns: number;
  tokens: number;
}

export interface UsageReadoutProps {
  /** how full the agent's context is, from 0 to 1. Left out when the agent does not say */
  context?: number;
  /** the agent, for when its usage is not known */
  agent?: string;
  /** tokens, for the whole session */
  read?: number;
  cached?: number;
  written?: number;
  turns?: number;
  /** whose account pays: "Runs on Sam’s API key" */
  account?: ReactNode;
  /** in a shared session: everyone who prompted, in the order they joined, never by how much */
  people?: readonly UsagePerson[];
  /** tokens spent on summaries that nobody prompted */
  summaries?: number;
  /** the plan's limits, when the agent reports them: "This week", "41% used · resets Monday" */
  limits?: readonly { label: string; value: string }[];
  /** only what the provider or the owner's own prices say. It is never an estimate */
  cost?: string;
  onCompact?: () => void;
}

function Ring({ value }: { value: number }) {
  // a radius whose way round is 100, so the dash is a percentage
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={styles.ring}>
      <circle cx="20" cy="20" r="15.915" pathLength={100} className={styles.track} />
      <circle
        cx="20"
        cy="20"
        r="15.915"
        pathLength={100}
        strokeDasharray={`${Math.round(value * 100)} 100`}
        className={styles.fill}
      />
    </svg>
  );
}

function Rows({ rows }: { rows: readonly (readonly [string, string | undefined])[] }) {
  return (
    <dl className={styles.rows}>
      {rows.map(([label, value]) =>
        value === undefined ? null : (
          <div key={label} className={styles.row}>
            <dt className={styles.label}>{label}</dt>
            <dd className={styles.value}>{value}</dd>
          </div>
        ),
      )}
    </dl>
  );
}

const tokens = (value: number | undefined) =>
  value === undefined ? undefined : formatTokens(value);

/**
 * How full the agent's context is, as a ring and a percentage under the composer. It opens to
 * the tokens used, whose account pays and, in a shared session, who prompted how much. It is
 * for the owner. It updates at the end of a turn, so the number does not flicker.
 */
export function UsageReadout({
  context,
  agent = "Claude",
  read,
  cached,
  written,
  turns,
  account,
  people = [],
  summaries,
  limits = [],
  cost,
  onCompact,
}: UsageReadoutProps) {
  if (context === undefined) {
    return <span className={styles.unavailable}>Usage unavailable for {agent}</span>;
  }
  const percent = Math.round(context * 100);
  const nearlyFull = context > NEARLY_FULL;
  const total = people.reduce((sum, person) => sum + person.tokens, summaries ?? 0);
  const trigger = (
    <PopoverTrigger
      aria-label={`Context ${percent}% used`}
      data-slot="usage-readout"
      data-nearly-full={nearlyFull || undefined}
      className={cn(styles.trigger)}
    >
      <Ring value={context} />
      {percent}%
    </PopoverTrigger>
  );
  return (
    <Popover>
      {nearlyFull ? (
        <Tooltip>
          <TooltipTrigger render={trigger} />
          <TooltipContent>Nearly full. Compact the conversation</TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      <PopoverContent align="end" side="top" className={cn(styles.panel)}>
        <PopoverTitle>Context · {percent}% full</PopoverTitle>
        <Rows
          rows={[
            ["Read", tokens(read)],
            ["From cache", tokens(cached)],
            ["Written", tokens(written)],
            ["Turns", turns === undefined ? undefined : String(turns)],
            ["Cost", cost],
            ...limits.map(({ label, value }) => [label, value] as const),
          ]}
        />
        {account !== undefined && (
          <p className={styles.account}>
            <Icon icon={Key} size={14} />
            {account}
          </p>
        )}
        {people.length > 0 && (
          <table className={styles.people}>
            <thead className={styles.srOnly}>
              <tr>
                <th scope="col">Who</th>
                <th scope="col">Turns</th>
                <th scope="col">Tokens</th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <tr key={person.name}>
                  <th scope="row">
                    <span className={styles.person}>
                      <Avatar
                        name={person.name}
                        size="sm"
                        decorative
                        {...(person.presence === undefined ? {} : { presence: person.presence })}
                      />
                      {person.name.split(" ")[0]}
                    </span>
                  </th>
                  <td>
                    {person.turns} {person.turns === 1 ? "turn" : "turns"}
                  </td>
                  <td>{formatTokens(person.tokens)}</td>
                </tr>
              ))}
              {summaries !== undefined && (
                <tr>
                  <th scope="row" className={styles.label}>
                    Summaries
                  </th>
                  <td />
                  <td>{formatTokens(summaries)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Session</th>
                <td />
                <td>{formatTokens(total)}</td>
              </tr>
            </tfoot>
          </table>
        )}
        {onCompact && (
          <div className={styles.compact}>
            <Button variant="outline" size="sm" onClick={onCompact}>
              <Icon icon={Compact} />
              Compact the conversation
            </Button>
            <span className={styles.label}>Folds older turns into a summary</span>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
