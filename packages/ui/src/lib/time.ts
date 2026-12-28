/**
 * How long something took, as the thread writes it: "0.8s", "3.1s", "12s", "1m 10s", "1h 4m".
 * Under ten seconds it keeps one decimal, unless that decimal is zero.
 */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, ms) / 1000;
  if (seconds < 9.95) {
    const tenths = Math.round(seconds * 10) / 10;
    return `${Number.isInteger(tenths) ? tenths.toFixed(0) : tenths.toFixed(1)}s`;
  }
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole}s`;
  const minutes = Math.floor(whole / 60);
  if (minutes < 60) return `${minutes}m ${whole % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

/** The time of day something happened, in the reader's own format: "10:12". */
export function formatClock(time: Date): string {
  return clock.format(time);
}

const count = new Intl.NumberFormat();

/** A whole number with the reader's own grouping: "1,240". */
export function formatNumber(value: number): string {
  return count.format(value);
}

/** A number of tokens, short: "840", "8.2k", "196k", "1.4M". */
export function formatTokens(value: number): string {
  if (value < 1000) return String(Math.round(value));
  // from 999,500 up, thousands would round to "1000k"
  const [scaled, unit] = value < 999_500 ? [value / 1000, "k"] : [value / 1_000_000, "M"];
  const short = scaled < 9.95 ? Math.round(scaled * 10) / 10 : Math.round(scaled);
  return `${short}${unit}`;
}
