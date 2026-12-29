import { describe, expect, it } from "vitest";

import { fakeAgent } from "./fake.ts";
import { ABILITY_NAMES, mismatches, table } from "./report.ts";
import { tryAbilities } from "./suite.ts";

describe("tryAbilities", () => {
  it("agrees with an agent that does what it declares", async () => {
    const report = await tryAbilities({
      adapter: fakeAgent({
        declares: ["permissionRequests", "editablePermissionInput", "resume"],
        asks: true,
        remembers: true,
      }),
      only: ["permissionRequests", "editablePermissionInput", "resume", "tokenUsage", "guard"],
    });

    expect(mismatches(report)).toEqual([]);
    expect(report.abilities.resume?.works).toBe(true);
    expect(report.abilities.tokenUsage?.works).toBe(false);
  });

  it("catches an ability that is declared and does not work", async () => {
    const report = await tryAbilities({
      adapter: fakeAgent({
        declares: ["permissionRequests", "resume"],
        asks: true,
        ignoresAnswers: true,
      }),
      only: ["permissionRequests", "resume"],
    });

    expect(mismatches(report)).toEqual([
      "resume is declared and does not work",
      "permissionRequests is declared and does not work",
    ]);
  });

  it("finds an ability that works and is not declared", async () => {
    const report = await tryAbilities({
      adapter: fakeAgent({ declares: [], remembers: true }),
      only: ["resume"],
    });

    expect(mismatches(report)).toEqual(["resume works and is not declared"]);
  });

  it("takes a refusal by the adapter as a no", async () => {
    const report = await tryAbilities({ adapter: fakeAgent({ declares: [] }), only: ["guard"] });

    expect(report.abilities.guard).toMatchObject({ declared: false, works: false });
  });

  it("does not blame the agent for a question the probe could not ask", async () => {
    const report = await tryAbilities({
      adapter: fakeAgent({ declares: ["editablePermissionInput"] }),
      only: ["editablePermissionInput"],
    });

    expect(report.abilities.editablePermissionInput?.works).toBeUndefined();
    expect(mismatches(report)).toEqual([]);
  });

  it("says nothing about an agent whose program stops", async () => {
    const report = await tryAbilities({
      adapter: fakeAgent({ declares: ["resume"], dies: true, remembers: true }),
      only: ["resume"],
    });

    expect(report.abilities.resume?.works).toBeUndefined();
  });
});

describe("trying again", () => {
  it("asks again when the agent did not give the probe its chance, and takes the answer", async () => {
    const steady = fakeAgent({ declares: ["editablePermissionInput"], asks: true });
    const never = fakeAgent({ declares: ["editablePermissionInput"] });
    let starts = 0;
    const report = await tryAbilities({
      // The first session never asks, as a model that skips a step would.
      adapter: { ...steady, start: (options) => (starts++ === 0 ? never : steady).start(options) },
      only: ["editablePermissionInput"],
    });

    expect(report.abilities.editablePermissionInput?.works).toBe(true);
    expect(starts).toBe(2);
  });

  it("does not ask again when the answer was no", async () => {
    const agent = fakeAgent({ declares: ["tokenUsage"] });
    let starts = 0;
    const report = await tryAbilities({
      adapter: {
        ...agent,
        start(options) {
          starts += 1;
          return agent.start(options);
        },
      },
      only: ["tokenUsage"],
    });

    expect(report.abilities.tokenUsage?.works).toBe(false);
    expect(starts).toBe(1);
  });
});

describe("table", () => {
  it("has a row for every ability and a column for every agent", async () => {
    const one = await tryAbilities({
      adapter: fakeAgent({ declares: ["resume"], remembers: true }),
      only: ["resume", "guard"],
    });
    const linux = { ...one, platform: "linux" };
    const text = table([linux, { ...linux, program: "Other", platform: "darwin", abilities: {} }]);

    expect(text).toContain("| Ability | Fake, Linux | Other, macOS |");
    expect(text).toContain("| A conversation carries on in a new process | yes | not known |");
    expect(text.split("\n").filter((line) => line.startsWith("| ")).length).toBe(
      ABILITY_NAMES.length + 2,
    );
  });

  it("says a limit once when an agent has it on several systems", async () => {
    const one = await tryAbilities({ adapter: fakeAgent({ declares: [] }), only: ["guard"] });
    const reports = ["linux", "darwin"].map((platform) => ({ ...one, platform }));

    expect(table(reports).match(/guard: /g)).toHaveLength(1);
    expect(table(reports)).toContain("- Fake, Linux; Fake, macOS. guard: ");
  });
});
