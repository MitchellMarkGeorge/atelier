import { tryAbilities } from "@atelier/agent-testing";
import type { Ability } from "@atelier/agent-core";
import { describe, expect, it } from "vitest";

import { CAPABILITIES } from "./adapter.ts";
import { program, withStandIn } from "./testing/codex.ts";
import { obedient } from "./testing/obedient.ts";

/**
 * These say something about who is signed in, and the stand-in has no account.
 * Only a run on a signed-in computer can answer them.
 */
const NEED_AN_ACCOUNT: readonly Ability[] = ["signInStatus", "accountDetails", "limitEvents"];

/**
 * The probe counts tool results to know the agent tried. Codex refuses a file
 * change into a closed folder before there is a step to report, so the probe
 * cannot say. `adapter.test.ts` checks the file itself.
 */
const NOT_JUDGED: readonly Ability[] = ["sandboxFileTools", "heldApprovalFromSubagent"];

describe.skipIf(program === undefined)(
  "the shared probes, on the real Codex with a stand-in model",
  () => {
    it("find every ability to be what the adapter declares", { timeout: 240_000 }, async () => {
      const { adapter, model } = await withStandIn(obedient);
      try {
        const report = await tryAbilities({ adapter, atOnce: 4 });
        const seen = Object.fromEntries(
          Object.entries(report.abilities)
            .filter(
              ([ability]) => ![...NEED_AN_ACCOUNT, ...NOT_JUDGED].some((name) => name === ability),
            )
            .map(([ability, line]) => [ability, line.works ?? line.observed]),
        );
        const declared = Object.fromEntries(
          Object.entries(CAPABILITIES).filter(([ability]) => ability in seen),
        );
        expect(seen).toEqual(declared);
      } finally {
        await model.close();
      }
    });
  },
);
