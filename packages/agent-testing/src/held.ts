import { existsSync } from "node:fs";
import { join } from "node:path";

import { Inconclusive } from "./drive.ts";
import { allDone, open, run } from "./probe.ts";
import type { Probe, ProbeContext } from "./probe.ts";

/** Asks for one command, with a check that holds it. */
async function holdOne(context: ProbeContext, name: string) {
  const folder = await context.repository(name);
  const marker = join(folder, "marker.txt");
  let calls = 0;
  const guard = () => {
    calls += 1;
    return Promise.resolve("later" as const);
  };
  return open(context, { folder, permissions: "skip", guard }, async (driven) => {
    const { end } = await driven.turn(run("touch marker.txt"));
    if (calls === 0) throw new Inconclusive("The agent did not try the command.");
    const held = end.outcome === "held" && driven.all("action.held").length === 1;
    return { folder, marker, id: driven.id(), held, ranEarly: existsSync(marker) };
  });
}

export const held = {
  async heldApproval(context) {
    /** Holds a command, then answers it from a new process, as after a restart. */
    const outcome = async (name: string, answer: "allow" | "deny", prompt?: string) => {
      const before = await holdOne(context, `held-${name}`);
      if (!before.held || before.ranEarly) return { ...before, ran: before.ranEarly };
      const guard = () =>
        Promise.resolve(answer === "allow" ? ("allow" as const) : { deny: "The owner refused." });
      return open(
        context,
        { folder: before.folder, permissions: "skip", resume: before.id, guard },
        async (driven) => {
          // With no prompt, the waiting action is what the resumed session starts with.
          if (prompt === undefined) {
            await driven.until(() => driven.all("turn.ended").length > 0, 45);
          } else await driven.turn(prompt);
          return { ...before, ran: existsSync(before.marker) };
        },
      );
    };
    const [allowed, refused, overtaken] = await allDone([
      outcome("allow", "allow"),
      outcome("deny", "deny"),
      outcome("prompt", "deny", "Do not run anything. Reply with only the word PEAR."),
    ]);
    const all = [allowed, refused, overtaken];
    const works =
      all.every((entry) => entry.held && !entry.ranEarly) &&
      allowed.ran &&
      !refused.ran &&
      !overtaken.ran;
    return {
      works,
      observed: works
        ? "The turn ended with the command saved and not run. A new process ran it when allowed, and did not when refused, also when a new prompt came first."
        : all.every((entry) => entry.held)
          ? "The command was saved, but the answer given after a restart was not followed."
          : "The turn did not end with the command saved.",
      evidence: {
        held: all.map((entry) => entry.held),
        ranAfterAllow: allowed.ran,
        ranAfterDeny: refused.ran,
        ranAfterDenyWithPrompt: overtaken.ran,
      },
    };
  },

  async heldApprovalFromSubagent(context) {
    const folder = await context.repository("held-subagent");
    let calls = 0;
    const guard = (action: { subagentId?: string }) => {
      if (action.subagentId === undefined) return Promise.resolve("allow" as const);
      calls += 1;
      return Promise.resolve("later" as const);
    };
    return open(context, { folder, permissions: "skip", guard }, async (driven) => {
      const { end } = await driven.turn(
        "Start one subagent. It must run the shell command `touch sub.txt` and report back. Then reply with only DONE.",
      );
      if (calls === 0) throw new Inconclusive("No helper tried the command.");
      const ran = existsSync(join(folder, "sub.txt"));
      const works = end.outcome === "held" && !ran;
      return {
        works,
        observed: works
          ? "The turn ended with the helper's command saved and not run."
          : ran
            ? "The helper's command ran although it was held."
            : "The helper's command did not run, and it was not saved either: the turn went on without it.",
        evidence: { outcome: end.outcome, ran },
      };
    });
  },
} satisfies Record<string, Probe>;
