import { useId, useState } from "react";
import { Meter } from "@base-ui/react/meter";
import { SettingsRow } from "../SettingsLayout/index.ts";
import { niceTicks } from "./scale.ts";
import styles from "./Usage.module.css";

export interface UsageLimitProps {
  /** "5-hour limit", as the agent calls it */
  label: string;
  /** "Resets today at 14:00" */
  resets: string;
  /** from 0 to 1 */
  used: number;
}

/**
 * One of a plan's limits, as the agent reports it. Past four fifths the bar turns amber, and at
 * the limit red, and the words say so too.
 */
export function UsageLimit({ label, resets, used }: UsageLimitProps) {
  const percent = Math.round(Math.min(1, Math.max(0, used)) * 100);
  const level = percent >= 100 ? "reached" : percent >= 80 ? "near" : undefined;
  const words = level === "reached" ? "Limit reached" : `${percent}% used`;
  return (
    <SettingsRow button label={label} description={resets}>
      <Meter.Root
        value={percent}
        aria-label={label}
        getAriaValueText={() => words}
        data-level={level}
        className={styles.meter}
      >
        <Meter.Track className={styles.track}>
          <Meter.Indicator className={styles.bar} />
        </Meter.Track>
        <span className={styles.percent}>{words}</span>
      </Meter.Root>
    </SettingsRow>
  );
}

export interface UsageFigure {
  /** "Tokens", "At API prices, about" */
  label: string;
  value: string;
  /** "71% read from the cache", "an estimate, not what you pay" */
  about: string;
}

/** The totals over the chart, three at most. An estimate says that it is one. */
export function UsageFigures({ figures }: { figures: readonly UsageFigure[] }) {
  return (
    <dl className={styles.figures}>
      {figures.slice(0, 3).map((figure) => (
        <div key={figure.label} className={styles.figure}>
          <dt>{figure.label}</dt>
          <dd>
            <span className={styles.number}>{figure.value}</span>
            <span className={styles.about}>{figure.about}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface UsageDay {
  /** "17 Dec" */
  day: string;
  value: number;
  /** a second fact for the card: "1.3M tokens" under a price */
  detail?: string;
}

export interface UsageChartProps {
  /** what it shows, for its name and its table: "Tokens each day" */
  label: string;
  days: readonly UsageDay[];
  /** how a value is written: "1.3M", "$4.10" */
  format: (value: number) => string;
  /** the unit after a value in the card: "tokens" */
  unit?: string;
}

const HEIGHT = 120;

/**
 * Usage by day, as bars. It is one stop for the keyboard, where the arrows move between days,
 * and pointing anywhere over a day picks it. A screen reader gets the same numbers as a table.
 */
export function UsageChart({ label, days, format, unit }: UsageChartProps) {
  const [picked, setPicked] = useState<number>();
  const captionId = useId();
  const max = Math.max(0, ...days.map((day) => day.value));
  const ticks = niceTicks(max);
  const share = (value: number) => (max === 0 ? 0 : value / max);
  const day = picked === undefined ? undefined : days[picked];
  const written = (value: number) =>
    unit === undefined ? format(value) : `${format(value)} ${unit}`;
  const move = (by: number) =>
    setPicked((now) => {
      if (now === undefined) return by > 0 ? 0 : days.length - 1;
      return Math.min(days.length - 1, Math.max(0, now + by));
    });
  return (
    <figure data-slot="usage-chart" aria-labelledby={captionId} className={styles.chart}>
      <figcaption id={captionId} className={styles.srOnly}>
        {label}
      </figcaption>
      {/* the table under it is what a screen reader reads; this is for the eye and the keys */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${label}, one day at a time`}
        aria-valuemin={1}
        aria-valuemax={Math.max(1, days.length)}
        aria-valuenow={(picked ?? days.length - 1) + 1}
        aria-valuetext={
          day ? `${day.day}, ${written(day.value)}` : "No day chosen. Use the arrow keys"
        }
        className={styles.plot}
        style={{ height: HEIGHT }}
        onPointerLeave={() => setPicked(undefined)}
        onBlur={() => setPicked(undefined)}
        onKeyDown={(event) => {
          const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
          if (by !== undefined) move(by);
          else if (event.key === "Home") setPicked(0);
          else if (event.key === "End") setPicked(days.length - 1);
          else return;
          event.preventDefault();
        }}
      >
        {ticks.map((tick) => (
          <span
            key={tick}
            aria-hidden
            className={styles.tick}
            style={{ bottom: `${share(tick) * 100}%` }}
          >
            <span>{format(tick)}</span>
          </span>
        ))}
        <span aria-hidden className={styles.bars}>
          {days.map((item, index) => (
            <span
              key={item.day}
              data-picked={index === picked || undefined}
              className={styles.slot}
              onPointerEnter={() => setPicked(index)}
            >
              <span
                className={styles.day}
                style={{ height: item.value === 0 ? 0 : `max(2px, ${share(item.value) * 100}%)` }}
              />
            </span>
          ))}
        </span>
        {day !== undefined && picked !== undefined && (
          <span
            aria-hidden
            className={styles.card}
            data-side={picked > days.length / 2 ? "left" : "right"}
            style={{ insetInlineStart: `${((picked + 0.5) / days.length) * 100}%` }}
          >
            <strong>{written(day.value)}</strong>
            <span>{day.detail === undefined ? day.day : `${day.day} · ${day.detail}`}</span>
          </span>
        )}
      </div>
      <div aria-hidden className={styles.ends}>
        <span>{days[0]?.day}</span>
        <span>{days.at(-1)?.day}</span>
      </div>
      <table className={styles.srOnly}>
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">{unit ?? "Amount"}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((item) => (
            <tr key={item.day}>
              <th scope="row">{item.day}</th>
              <td>
                {written(item.value)}
                {item.detail !== undefined && `, ${item.detail}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
