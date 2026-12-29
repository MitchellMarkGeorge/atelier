import { readFile, readdir } from "node:fs/promises";

import { Report, mismatches } from "@atelier/agent-testing";
import { describe, expect, it } from "vitest";

import { CAPABILITIES } from "./adapter.ts";

const folder = new URL("../abilities/", import.meta.url);

/** What the probes saw the real Claude Code do, on each system it was tried on. */
const reports = await Promise.all(
  (await readdir(folder)).map(async (file) =>
    Report.parse(JSON.parse(await readFile(new URL(file, folder), "utf8"))),
  ),
);

describe("what the adapter declares", () => {
  it.each(reports)("is what was seen on $platform", (report) => {
    expect(mismatches(report)).toEqual([]);
    expect(Object.keys(report.abilities)).toEqual(Object.keys(CAPABILITIES));
  });

  it("was seen for every ability on at least one of them", () => {
    // Some need a personal sign-in, which the Linux machine does not have.
    const seen = reports.flatMap((report) =>
      Object.entries(report.abilities).flatMap(([ability, line]) =>
        line.works === undefined ? [] : [ability],
      ),
    );
    expect(new Set(seen)).toEqual(new Set(Object.keys(CAPABILITIES)));
  });
});
