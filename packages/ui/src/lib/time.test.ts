import { describe, expect, it } from "vitest";
import { formatDuration } from "./time.ts";

describe("formatDuration", () => {
  it("keeps one decimal under ten seconds", () => {
    expect(formatDuration(800)).toBe("0.8s");
    expect(formatDuration(3140)).toBe("3.1s");
  });
  it("drops a zero decimal", () => {
    expect(formatDuration(6000)).toBe("6s");
    expect(formatDuration(0)).toBe("0s");
  });
  it("rounds to whole seconds from ten seconds", () => {
    expect(formatDuration(9960)).toBe("10s");
    expect(formatDuration(12_400)).toBe("12s");
  });
  it("writes minutes and hours", () => {
    expect(formatDuration(70_000)).toBe("1m 10s");
    expect(formatDuration(134_000)).toBe("2m 14s");
    expect(formatDuration(3_840_000)).toBe("1h 4m");
  });
});
