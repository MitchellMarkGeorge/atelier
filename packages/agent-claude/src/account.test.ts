import { describe, expect, it } from "vitest";

import { limitsFrom } from "./account.ts";

describe("limitsFrom", () => {
  it("reads each window as a fraction, and those of one model by its name", () => {
    const limits = limitsFrom({
      rate_limits_available: true,
      rate_limits: {
        five_hour: { utilization: 22, resets_at: "2026-12-29T10:00:00Z" },
        seven_day: { utilization: 57, resets_at: null },
        seven_day_opus: null,
        model_scoped: [{ display_name: "Fable", utilization: 95, resets_at: null }],
        extra_usage: { is_enabled: true, utilization: 10 },
      },
    });

    expect(limits).toEqual([
      { window: "five_hour", used: 0.22, resetsAt: "2026-12-29T10:00:00Z" },
      { window: "seven_day", used: 0.57 },
      { window: "Fable", used: 0.95 },
    ]);
  });

  it("gives nothing when the sign-in has no limits, or the reply is not understood", () => {
    expect(limitsFrom({ rate_limits_available: false, rate_limits: null })).toBeUndefined();
    expect(limitsFrom("something new")).toBeUndefined();
  });
});
