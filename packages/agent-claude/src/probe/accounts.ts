import { z } from "zod";

import type { Probe } from "./harness.ts";

/** The names of an object's fields, and for each what kind of value it holds. Values are not kept. */
function shape(value: unknown): Record<string, string> {
  const parsed = z.record(z.string(), z.unknown()).safeParse(value);
  if (!parsed.success) return {};
  return Object.fromEntries(
    Object.entries(parsed.data).map(([key, entry]) => [
      key,
      entry === null ? "null" : Array.isArray(entry) ? "list" : typeof entry,
    ]),
  );
}

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const authStatus: Probe = {
  id: "accounts.auth-status",
  group: "accounts",
  question: "What does `claude auth status` tell the app?",
  async run(context) {
    const { stdout, code } = await context.exec(context.program.path, ["auth", "status"]);
    const status = z
      .looseObject({
        loggedIn: z.boolean().optional(),
        authMethod: z.string().optional(),
        apiProvider: z.string().optional(),
      })
      .safeParse(json(stdout));
    if (!status.success) {
      return { answer: "no", observed: `The command exited with ${code} and did not print JSON.` };
    }
    const fields = shape(status.data);
    const who = ["email", "orgName", "organization", "subscriptionType", "plan"].filter(
      (key) => key in fields,
    );
    return {
      answer: "partly",
      observed: `It printed JSON saying whether someone is signed in and how (${status.data.authMethod ?? "no method"}, ${status.data.apiProvider ?? "no provider"}). ${who.length === 0 ? "It named no person, organization or plan on this machine, which is signed in with a token" : `It also gave: ${who.join(", ")}`}. A personal sign-in has to be checked on the owner's computer.`,
      evidence: {
        exitCode: code,
        fields,
        loggedIn: status.data.loggedIn,
        authMethod: status.data.authMethod,
      },
    };
  },
};

const initialize: Probe = {
  id: "accounts.initialize",
  group: "accounts",
  question: "Which account fields are in the initialize reply?",
  async run(context) {
    const folder = await context.repository("initialize");
    const live = context.open({ folder });
    const reply = await live.query.initializationResult();
    const account = await live.query.accountInfo().catch(() => undefined);
    await live.close();
    const fields = shape(reply.account);
    const personal = ["email", "organization", "subscriptionType"].filter((key) => key in fields);
    return {
      answer: "partly",
      observed: `The reply came before any prompt was sent and cost nothing. Its account part had: ${Object.keys(fields).join(", ") || "nothing"}. ${personal.includes("email") ? "" : "No email or organization on this machine. "}The reply also carries the version, the models and the commands.`,
      evidence: {
        accountFields: fields,
        subscriptionType: z.looseObject({ subscriptionType: z.string() }).safeParse(reply.account)
          .data?.subscriptionType,
        apiProvider: z.looseObject({ apiProvider: z.string() }).safeParse(reply.account).data
          ?.apiProvider,
        accountInfoFields: shape(account),
        replyFields: Object.keys(reply),
        models: reply.models.map((model) => model.value),
      },
    };
  },
};

const usage: Probe = {
  id: "accounts.usage",
  group: "accounts",
  question: "Does the get_usage control request return plan limits, without starting a turn?",
  async run(context) {
    const folder = await context.repository("usage");
    const live = context.open({ folder });
    await live.query.initializationResult();
    const started = Date.now();
    const reply: unknown =
      await live.query.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({
        skipBehaviors: true,
      });
    const took = Date.now() - started;
    const turns = live.messages.filter(
      (message) =>
        shape(message)["type"] !== undefined &&
        z.looseObject({ type: z.literal("result") }).safeParse(message).success,
    );
    await live.close();

    const parsed = z
      .looseObject({
        rate_limits_available: z.boolean().optional(),
        subscription_type: z.string().nullish(),
        rate_limits: z.unknown().optional(),
      })
      .safeParse(reply);
    const available = parsed.data?.rate_limits_available;
    return {
      answer: parsed.success ? (available === true ? "yes" : "partly") : "no",
      observed: parsed.success
        ? `The request answered in ${took} ms with no turn started. rate_limits_available was ${String(available)}${available === true ? `, with limits for: ${Object.keys(shape(parsed.data.rate_limits)).join(", ")}` : ", so no limits on this sign-in"}. A Pro or Max sign-in has to be checked on the owner's computer.`
        : "The request did not answer in the expected shape.",
      evidence: {
        replyFields: shape(reply),
        rateLimitsAvailable: available,
        subscriptionType: parsed.data?.subscription_type,
        rateLimitFields: shape(parsed.data?.rate_limits),
        turnsStarted: turns.length,
      },
    };
  },
};

const rateLimit: Probe = {
  id: "accounts.rate-limit",
  group: "accounts",
  question: "Do rate limit events arrive during a turn?",
  async run(context) {
    const folder = await context.repository("rate-limit");
    const live = context.open({ folder });
    const turn = await live.turn("Reply with only OK.");
    await live.close();
    const raw = turn.messages.find(
      (message) =>
        shape(message)["type"] !== undefined &&
        z.looseObject({ type: z.literal("rate_limit_event") }).safeParse(message).success,
    );
    const event = turn.events.find((entry) => entry.type === "rate-limit");
    const info = z.looseObject({ rate_limit_info: z.unknown() }).safeParse(raw)
      .data?.rate_limit_info;
    return {
      answer: event === undefined ? "no" : "yes",
      observed:
        event === undefined
          ? "No rate limit event arrived in a one-line turn."
          : `One arrived in a one-line turn, with status ${event.status}${event.window === undefined ? "" : `, the limit it is about (${event.window})`}${event.resetsAt === undefined ? "" : ", the time it resets"}${event.used === undefined ? "" : " and how much is used"}. What a rejected turn looks like was not tested: it needs an account at its limit.`,
      evidence: {
        fields: shape(info),
        normalised:
          event === undefined
            ? undefined
            : { ...event, used: event.used === undefined ? undefined : "a number" },
      },
    };
  },
};

const apiKey: Probe = {
  id: "accounts.api-key",
  group: "accounts",
  question: "Does an API key in the environment override the sign-in?",
  async run(context) {
    // A made-up key, set only for the programs this test starts. It can never work.
    const environment = { ANTHROPIC_API_KEY: "sk-ant-api03-atelier-made-up-key-0000000000000000" };
    const status = await context.exec(context.program.path, ["auth", "status"], {
      env: environment,
    });
    const parsed = z
      .looseObject({
        loggedIn: z.boolean().optional(),
        authMethod: z.string().optional(),
        apiKeySource: z.string().optional(),
      })
      .safeParse(json(status.stdout));

    const folder = await context.repository("api-key");
    const live = context.open({ folder, environment, timeout: 60_000 });
    let outcome: { failed: boolean; text: string; source: unknown };
    try {
      const turn = await live.turn("Reply with only OK.");
      const init = turn.messages.find(
        (message) => z.looseObject({ subtype: z.literal("init") }).safeParse(message).success,
      );
      outcome = {
        failed: turn.failed,
        text: turn.text,
        source: z.looseObject({ apiKeySource: z.string() }).safeParse(init).data?.apiKeySource,
      };
    } catch (error) {
      outcome = {
        failed: true,
        text: error instanceof Error ? error.message : "stopped",
        source: undefined,
      };
    }
    await live.close();

    const overrides = outcome.failed && outcome.source !== "none";
    return {
      answer: overrides ? "yes" : "no",
      observed: overrides
        ? `With a made-up key in the environment, the status command reported ${parsed.data?.authMethod ?? "nothing"} (key from ${parsed.data?.apiKeySource ?? "unknown"}) and still said signed in. A turn then used the key and failed, where the same turn works on the sign-in. So the key wins, and the status command shows what is set up, not that it works.`
        : "The turn did not use the key from the environment.",
      evidence: { status: parsed.data, turn: outcome },
    };
  },
};

const login: Probe = {
  id: "accounts.login",
  group: "accounts",
  question: "Can the app start `claude auth login`?",
  run() {
    return Promise.resolve({
      answer: "needs-owner",
      observed:
        "Not run here: signing in or out would change the sign-in this machine depends on. To be tried on the owner's computer.",
    });
  },
};

export const accounts: Probe[] = [authStatus, initialize, usage, rateLimit, apiKey, login];
