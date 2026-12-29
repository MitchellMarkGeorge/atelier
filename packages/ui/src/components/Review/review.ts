import type { StatusDotState } from "../StatusDot/index.ts";

/** What one reviewer has said. `asked` is nothing yet. */
export type Verdict = "asked" | "changes" | "commented" | "approved" | "out-of-date";

export interface Reviewer {
  name: string;
  presence?: 1 | 2 | 3 | 4 | 5 | 6;
  verdict: Verdict;
  /** their comments that are still open */
  open?: number;
  /** when they were asked, or last said something: "10:29" */
  time?: string;
  /** what they were asked to look at, in the owner's words */
  note?: string;
  /** the checkpoint they approved: "#6" */
  checkpoint?: string;
  /** turns, and files changed, since they approved */
  turns?: number;
  since?: number;
  /** they commented without being asked */
  unasked?: boolean;
}

export interface ReviewProgress {
  /** comments the agent is working on */
  fixing?: number;
  /** comments that were fixed, and wait for the reviewer to look */
  fixed?: number;
}

export interface ReviewSaid {
  dot: StatusDotState;
  words: string;
  more?: string;
}

const first = (name: string) => name.split(" ")[0] ?? name;

function list(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** The worst news leads: changes first, then an approval that no longer counts, then the rest. */
const ORDER: readonly Verdict[] = ["changes", "out-of-date", "commented", "asked", "approved"];

/**
 * Where a review stands, for its owner. With several reviewers the worst news leads and the
 * next follows it: "Jonas wants changes · Dev approved".
 */
export function describeReview(
  everyone: readonly Reviewer[],
  { fixing = 0, fixed = 0 }: ReviewProgress = {},
): ReviewSaid | undefined {
  // a comment from someone who was not asked does not outrank an answer from someone who was
  const asked = everyone.filter((item) => item.unasked !== true);
  const reviewers = asked.length > 0 ? asked : everyone;
  const worst = ORDER.find((verdict) => reviewers.some((item) => item.verdict === verdict));
  if (worst === undefined) return undefined;
  const those = reviewers.filter((item) => item.verdict === worst);
  const names = list(those.map((item) => first(item.name)));
  const open = everyone.reduce((sum, item) => sum + (item.open ?? 0), 0);
  const many = those.length > 1;

  if (fixing > 0) {
    return {
      dot: "working",
      words: `${fixing} being fixed`,
      ...(open > 0 ? { more: `${open} open` } : {}),
    };
  }
  if (fixed > 0 && open === 0 && worst !== "approved") {
    return {
      dot: "done",
      words: `${fixed} fixed`,
      more: `${names} ${many ? "have" : "has"} been told`,
    };
  }

  const next = ORDER.slice(ORDER.indexOf(worst) + 1).find((verdict) =>
    reviewers.some((item) => item.verdict === verdict),
  );
  const others =
    next === undefined
      ? undefined
      : said(
          next,
          reviewers.filter((item) => item.verdict === next),
        );
  const more = open > 0 ? `${open} open` : others;
  switch (worst) {
    case "changes":
    case "commented":
      return {
        dot: worst === "changes" ? "waiting" : "idle",
        words: said(worst, those),
        ...(more === undefined ? {} : { more }),
      };
    case "out-of-date": {
      const since = Math.max(...those.map((item) => item.since ?? 0));
      return {
        dot: "waiting",
        words: "Approval out of date",
        ...(since > 0 ? { more: `${since} ${since === 1 ? "file" : "files"} since` } : {}),
      };
    }
    case "asked":
      return { dot: "idle", words: said(worst, those), ...(more === undefined ? {} : { more }) };
    default:
      return { dot: "done", words: said(worst, those) };
  }
}

function said(verdict: Verdict, those: readonly Reviewer[]): string {
  const names = list(those.map((item) => first(item.name)));
  switch (verdict) {
    case "changes":
      return `${names} ${those.length > 1 ? "want" : "wants"} changes`;
    case "commented":
      return `${names} commented`;
    case "asked":
      return `Asked ${names}`;
    case "approved":
      return `${names} approved`;
    default:
      return `${names}’s approval is out of date`;
  }
}
