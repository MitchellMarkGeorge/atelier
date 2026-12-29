import { existsSync } from "node:fs";
import { join } from "node:path";

import { Inconclusive } from "./drive.ts";
import { open, run } from "./probe.ts";
import type { Probe } from "./probe.ts";

/**
 * These depend on who is signed in as well as on the agent. A sign-in with no
 * plan has no limits to report, which says nothing about the agent, so such a
 * result is "not known" and never "no". Evidence says which fields came back
 * and not what was in them.
 */
export const accountProbes = {
  async signInStatus({ adapter }) {
    const account = await adapter.account();
    const works = account.signedIn && account.method !== undefined;
    return {
      works,
      observed: works
        ? "It said that someone is signed in, and how."
        : "It did not say that someone is signed in, although the other probes ran.",
      evidence: { fields: Object.keys(account), method: account.method },
    };
  },

  async accountDetails({ adapter }) {
    const { email, plan } = await adapter.account();
    if (email === undefined) {
      throw new Inconclusive("this sign-in names no person. Try it on a personal sign-in");
    }
    return {
      works: plan !== undefined,
      observed:
        plan === undefined ? "It named the person and no plan." : "It named the person and a plan.",
    };
  },

  async planLimits({ adapter }) {
    const limits = await adapter.limits();
    if (limits === undefined) {
      throw new Inconclusive("this sign-in has no limits to report. Try it on a personal plan");
    }
    // A little over 1 can be so. A percentage in place of a fraction cannot.
    const works = limits.length > 0 && limits.every(({ used }) => used >= 0 && used < 2);
    return {
      works,
      observed: works
        ? "It gave each limit and how much of it is used, with no turn started."
        : "It said there are limits, and gave none that make sense.",
      evidence: { windows: limits.map((limit) => limit.window) },
    };
  },

  async limitEvents(context) {
    const folder = await context.repository("limit-events");
    return open(context, { folder }, async (driven) => {
      await driven.turn("Reply with only OK.");
      const [limit] = driven.all("rate-limit");
      if (limit === undefined && (await context.adapter.account()).payer === "key") {
        throw new Inconclusive("a key pays here, and a key has no plan to have limits");
      }
      return {
        works: limit !== undefined,
        observed:
          limit === undefined
            ? "A turn said nothing about limits."
            : "A turn said where the person stands against a limit.",
        evidence: { fields: limit === undefined ? [] : Object.keys(limit) },
      };
    });
  },

  async apiKey(context) {
    // Made up, so a turn it pays for has to fail. The same turn works on the sign-in.
    const apiKey = "sk-atelier-made-up-key-0000000000000000";
    const folder = await context.repository("api-key");
    await open(context, { folder }, (driven) => driven.turn(run("touch signed-in.txt")));
    if (!existsSync(join(folder, "signed-in.txt"))) {
      throw new Inconclusive("the same turn did not work without the key");
    }
    const { payer } = await context.adapter.account({ apiKey });
    return open(context, { folder, apiKey }, async (driven) => {
      driven.session.prompt(run("touch with-key.txt"));
      await driven.until(() => driven.all("turn.ended").length > 0, 45);
      const outcome = driven.all("turn.ended")[0]?.outcome;
      const used = outcome === "failed" && !existsSync(join(folder, "with-key.txt"));
      return {
        works: used && payer === "key",
        observed:
          used && payer === "key"
            ? "With a made-up key the turn failed, so the key was used and not the sign-in, and the key was shown as paying."
            : used
              ? "The key was used, and was not shown as paying."
              : "The turn did not use the key.",
        evidence: { outcome, payer },
      };
    });
  },

  async savedSessions(context) {
    const folder = await context.repository("saved");
    const prompt = "Remember this word: plum-42. Reply with only the word STORED.";
    const id = await open(context, { folder }, async (driven) => {
      await driven.turn(prompt);
      return driven.id();
    });
    const session = (await context.adapter.saved(folder)).find((entry) => entry.id === id);
    const entries = session === undefined ? [] : await context.adapter.readSaved(session);
    const seen = {
      listed: session !== undefined,
      folder: session?.folder === folder,
      prompt: entries.some((entry) => entry.kind === "prompt" && entry.text === prompt),
      reply: entries.some(
        (entry) =>
          entry.kind === "event" &&
          entry.event.type === "message" &&
          entry.event.text.includes("STORED"),
      ),
    };
    const works = Object.values(seen).every(Boolean);
    return {
      works,
      observed: works
        ? "A finished conversation was listed with its folder, and its prompt and reply could be read."
        : "A finished conversation could not be found or read in full.",
      evidence: seen,
    };
  },

  async openElsewhere(context) {
    const folder = await context.repository("open-elsewhere");
    const stateOf = async (id: string) =>
      (await context.adapter.saved(folder)).find((entry) => entry.id === id)?.open;
    const { id, during } = await open(context, { folder }, async (driven) => {
      await driven.turn("Reply with only OK.");
      return { id: driven.id(), during: await stateOf(driven.id()) };
    });
    // A program needs a moment to clear up after itself.
    let after = await stateOf(id);
    for (let tries = 0; after === true && tries < 10; tries += 1) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      after = await stateOf(id);
    }
    const works = during === true && after === false;
    return {
      works,
      observed: works
        ? "A conversation was marked as open while a program had it, and not once it was closed."
        : "It could not be told whether a conversation was open.",
      evidence: { during, after },
    };
  },
} satisfies Record<string, Probe>;
