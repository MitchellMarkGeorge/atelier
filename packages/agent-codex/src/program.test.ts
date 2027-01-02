import { describe, expect, it } from "vitest";

import { MINIMUM_VERSION, compareVersions, parseVersion } from "./program.ts";

describe("finding Codex", () => {
  it("reads the version out of what the program prints", () => {
    expect(parseVersion("codex-cli 0.180.0\n")).toBe("0.180.0");
    expect(parseVersion("nothing")).toBeUndefined();
  });

  it("compares versions by their numbers", () => {
    expect(compareVersions("0.180.0", MINIMUM_VERSION)).toBe(0);
    expect(compareVersions("0.99.0", "0.180.0")).toBeLessThan(0);
    expect(compareVersions("1.0.0", "0.180.0")).toBeGreaterThan(0);
  });
});
