import { describe, expect, it } from "vitest";

import { compareVersions, parseVersion } from "./program.ts";

describe("parseVersion", () => {
  it("reads the version Claude Code prints", () => {
    expect(parseVersion("2.1.358 (Claude Code)\n")).toBe("2.1.358");
  });

  it("gives nothing when there is no version", () => {
    expect(parseVersion("command not found")).toBeUndefined();
  });
});

describe("compareVersions", () => {
  it("compares each part as a number", () => {
    expect(compareVersions("2.1.349", "2.1.349")).toBe(0);
    expect(compareVersions("2.1.99", "2.1.349")).toBeLessThan(0);
    expect(compareVersions("2.2.0", "2.1.349")).toBeGreaterThan(0);
  });
});
