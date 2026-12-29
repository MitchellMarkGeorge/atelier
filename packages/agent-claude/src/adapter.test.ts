import { readFile } from "node:fs/promises";

import { Report, mismatches } from "@atelier/agent-testing";
import { describe, expect, it } from "vitest";

import { CAPABILITIES } from "./adapter.ts";

describe("what the adapter declares", () => {
  it("is what the probes saw the real Claude Code do", async () => {
    const file = new URL("../abilities.json", import.meta.url);
    const report = Report.parse(JSON.parse(await readFile(file, "utf8")));

    expect(mismatches(report)).toEqual([]);
    const unknown = Object.entries(report.abilities).filter(([, line]) => line.works === undefined);
    // These two need a personal sign-in, and the report was made with a token.
    expect(unknown.map(([ability]) => ability)).toEqual(["accountDetails", "planLimits"]);
    expect(Object.keys(report.abilities)).toEqual(Object.keys(CAPABILITIES));
  });
});
