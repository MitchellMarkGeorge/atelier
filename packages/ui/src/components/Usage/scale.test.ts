import { describe, expect, it } from "vitest";
import { niceTicks } from "./scale.ts";

describe("niceTicks", () => {
  it.each([
    [1_300_000, [500_000, 1_000_000]],
    [4.1, [2, 4]],
    [1, [0.5, 1]],
    [0.3, [0.1, 0.2, 0.3]],
    [97, [25, 50, 75]],
  ])("rounds an axis up to %d", (max, ticks) => {
    expect(niceTicks(max)).toEqual(ticks);
  });

  it("has none when there is nothing to measure", () => {
    expect(niceTicks(0)).toEqual([]);
    expect(niceTicks(Number.NaN)).toEqual([]);
  });

  it("never goes past the largest value, or crowds the axis", () => {
    for (const max of [0.004, 7, 19, 240, 8_300, 61_000_000]) {
      const ticks = niceTicks(max);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.length).toBeLessThanOrEqual(4);
      expect(ticks.at(-1)).toBeLessThanOrEqual(max);
    }
  });
});
