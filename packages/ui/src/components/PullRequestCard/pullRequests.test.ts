import { expect, test } from "vitest";
import {
  describePullRequests,
  summarizeChecks,
  type CheckState,
  type PullRequest,
  type PullRequestState,
} from "./pullRequests.ts";

const checks = (...states: CheckState[]) =>
  states.map((state, index) => ({ name: `check ${index}`, state }));
const pull = (state: PullRequestState, ...states: CheckState[]): PullRequest => ({
  id: "1",
  number: "#1284",
  title: "Empty state",
  state,
  checks: checks(...states),
});

test("a failed check is said before one that is still running", () => {
  expect(summarizeChecks(undefined)).toBeUndefined();
  expect(summarizeChecks([])).toBeUndefined();
  expect(summarizeChecks(checks("passed", "passed"))?.words).toBe("Checks passed");
  expect(summarizeChecks(checks("passed", "running"))?.words).toBe("Checks running");
  expect(summarizeChecks(checks("running", "failed"))?.words).toBe("1 check failed");
  expect(summarizeChecks(checks("failed", "failed"))?.words).toBe("2 checks failed");
});

test("the pill says how many, or how far they are", () => {
  expect(describePullRequests([])).toBe("");
  expect(describePullRequests([pull("open", "passed")])).toBe("#1284");
  expect(describePullRequests([pull("open"), pull("open")])).toBe("2 pull requests");
  expect(describePullRequests([pull("open"), pull("not-opened")])).toBe("1 of 2 opened");
  expect(describePullRequests([pull("merged"), pull("open", "failed")])).toBe("1 of 2 merged");
  expect(describePullRequests([pull("merged"), pull("merged")])).toBe("Both merged");
  expect(describePullRequests([pull("merged"), pull("merged"), pull("merged")])).toBe(
    "3 pull requests merged",
  );
  expect(describePullRequests([pull("merged")])).toBe("#1284 merged");
  expect(describePullRequests([pull("not-opened")])).toBe("Not opened");
});

test("then the state that needs a person most, whichever one it is on", () => {
  const three = [pull("open", "running"), pull("changes-requested"), pull("open", "failed")];
  expect(describePullRequests(three)).toBe("3 pull requests · 1 check failed");
  expect(describePullRequests(three.slice(0, 2))).toBe("2 pull requests · changes requested");
  expect(describePullRequests(three.slice(0, 1))).toBe("#1284 · checks running");
});

test("ready to merge, once nothing stands in the way of any that is left", () => {
  const ready = { ...pull("open", "passed"), ready: true };
  expect(describePullRequests([ready])).toBe("#1284 · ready to merge");
  expect(describePullRequests([ready, pull("open", "passed")])).toBe("2 pull requests");
  expect(describePullRequests([ready, pull("open", "failed")])).toBe(
    "2 pull requests · 1 check failed",
  );
  expect(describePullRequests([ready, pull("merged")])).toBe("1 of 2 merged · ready to merge");
});
