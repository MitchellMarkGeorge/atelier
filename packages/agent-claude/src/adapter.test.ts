import { readFile, readdir } from "node:fs/promises";

import { Report, mismatches } from "@atelier/agent-testing";
import type { AgentEvent } from "@atelier/protocol";
import { describe, expect, it, vi } from "vitest";

import { CAPABILITIES, claudeAdapter } from "./adapter.ts";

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

describe("a program that is gone", () => {
  it("ends each turn it is given, so that none waits for ever", async () => {
    const adapter = claudeAdapter({
      program: { path: "/nowhere/claude", version: "2.1.358", supported: true },
    });
    const session = await adapter.start({ folder: "/" });
    const events: AgentEvent[] = [];
    session.onEvent((event) => events.push(event));

    for (const turns of [1, 2]) {
      session.prompt("Hello");
      await vi.waitFor(() => {
        expect(events).toHaveLength(turns);
      });
      expect(events.at(-1)).toMatchObject({ type: "turn.ended", outcome: "failed", died: true });
    }
    await session.stop();
  });
});
