export type CheckState = "running" | "passed" | "failed";

export interface PullRequestCheck {
  name: string;
  state: CheckState;
  /** "2m" */
  detail?: string;
}

/** `not-opened` is one that could not be: its card says why. */
export type PullRequestState =
  | "draft"
  | "open"
  | "changes-requested"
  | "merged"
  | "closed"
  | "not-opened";

export interface PullRequest {
  id: string;
  /** "#1284". One that is not opened yet has none */
  number?: string;
  title: string;
  /** which repository it is in, when the session has more than one: its row is named by it */
  repository?: string;
  state: PullRequestState;
  /** nothing on GitHub stands in its way */
  ready?: boolean;
  /** where it is on GitHub */
  href?: string;
  /** "feat/empty-cart" */
  from?: string;
  /** what it goes into: "main", or "#482" for one built on another */
  into?: string;
  checks?: readonly PullRequestCheck[];
  files?: number;
  added?: number;
  removed?: number;
}

export interface ChecksSummary {
  state: CheckState;
  /** "Checks passed", "1 check failed" */
  words: string;
}

/** A pull request's checks in a few words. A failure is said before anything still running. */
export function summarizeChecks(
  checks: readonly PullRequestCheck[] | undefined,
): ChecksSummary | undefined {
  if (checks === undefined || checks.length === 0) return undefined;
  const failed = checks.filter((check) => check.state === "failed").length;
  if (failed > 0) {
    return { state: "failed", words: `${failed} ${failed === 1 ? "check" : "checks"} failed` };
  }
  if (checks.some((check) => check.state === "running")) {
    return { state: "running", words: "Checks running" };
  }
  return { state: "passed", words: "Checks passed" };
}

/**
 * What the pill in the strip says of the session's pull requests: how many, or how far they
 * are, then the state that needs a person most, whichever one it is on.
 */
export function describePullRequests(all: readonly PullRequest[]): string {
  const [only] = all;
  if (only === undefined) return "";
  const count = all.length === 1 ? (only.number ?? "Pull request") : `${all.length} pull requests`;
  const merged = all.filter((item) => item.state === "merged").length;
  if (merged === all.length) return all.length === 2 ? "Both merged" : `${count} merged`;
  const ready = all.every((item) => item.state === "merged" || item.ready === true);
  if (merged > 0) return `${merged} of ${all.length} merged${ready ? " · ready to merge" : ""}`;
  const missing = all.filter((item) => item.state === "not-opened").length;
  if (missing > 0) {
    return all.length === 1 ? "Not opened" : `${all.length - missing} of ${all.length} opened`;
  }
  const failed = all.reduce(
    (sum, item) => sum + (item.checks ?? []).filter((check) => check.state === "failed").length,
    0,
  );
  if (failed > 0) return `${count} · ${failed} ${failed === 1 ? "check" : "checks"} failed`;
  if (all.some((item) => item.state === "changes-requested")) return `${count} · changes requested`;
  if (all.some((item) => summarizeChecks(item.checks)?.state === "running")) {
    return `${count} · checks running`;
  }
  if (ready) return `${count} · ready to merge`;
  return count;
}
