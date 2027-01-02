import { isAbsolute } from "node:path";

import { ABILITIES } from "@atelier/agent-core";
import type { AgentAdapter } from "@atelier/agent-core";
import { LOOPBACK, PROTOCOL_VERSION, RequestError, newId } from "@atelier/protocol";
import type {
  LoopbackName,
  LoopbackOutput,
  LoopbackRequest,
  PersonId,
  RequestId,
  SeenLimit,
  SessionId,
} from "@atelier/protocol";
import type { z } from "zod";

import { SessionWorker, isFolder, shown } from "./session.ts";
import type { Asked, Notice, StartRules, Surroundings } from "./session.ts";
import type { SavedSession, Store } from "./store.ts";
import { fingerprint, titleFrom } from "./text.ts";

/** What the program that starts a runner hands it. */
export interface RunnerOptions {
  readonly store: Store;
  readonly agents: readonly AgentAdapter[];
  /**
   * The rules an agent is started under: where its commands may not go, which
   * servers are held, what is checked before every action. Asked each time an
   * agent is started. What a project may run before its owner has agreed, and
   * which files always need a yes, would be decided here too.
   */
  readonly rules?: (session: SavedSession, agent: AgentAdapter) => StartRules | Promise<StartRules>;
  readonly now?: () => number;
  /** Receives what went wrong inside. Never a prompt or what an agent wrote. */
  readonly log?: (line: string) => void;
}

/** What the runner answers itself. A ticket for a socket is the server's. */
export type RunnerRequest = Exclude<LoopbackName, "socket.ticket">;

/** One function for each request in the contract. Each throws a `RequestError`. The input has been checked. */
export type Requests = {
  readonly [Name in RunnerRequest]: (input: LoopbackRequest<Name>) => Promise<LoopbackOutput<Name>>;
};

export interface Runner {
  readonly requests: Requests;
  /** Tells `listener` about everything that happens, after it is saved. Gives a function that stops it. */
  watch(listener: (notice: Notice) => void): () => void;
  /** Stops every agent. A turn that was running carries on when a runner starts again. */
  stop(): Promise<void>;
}

/** Starts a runner over what the store holds, and carries on with work that was cut off. */
export async function startRunner(options: RunnerOptions): Promise<Runner> {
  const { store } = options;
  const now = options.now ?? Date.now;
  const log = options.log ?? (() => undefined);
  const agents = new Map(options.agents.map((agent) => [agent.info().id, agent]));
  const person: PersonId = await store.person(newId("person", now()));
  const you = { kind: "person", id: person } as const;
  const listeners = new Set<(notice: Notice) => void>();
  const workers = new Map<SessionId, SessionWorker>();
  const running = new Map<RequestId, { fingerprint: string; reply: Promise<unknown> }>();

  /** The newest word on each limit. Kept in memory: usage will save it, and it is soon out of date. */
  const limits = new Map<string, Map<string, SeenLimit>>();
  const limitsOf = (agent: string) => [...(limits.get(agent)?.values() ?? [])];

  const around: Surroundings = {
    store,
    person,
    now,
    log,
    agent: (id) => agents.get(id),
    rules: async (session) => {
      const agent = agents.get(session.agent);
      return agent === undefined ? {} : ((await options.rules?.(session, agent)) ?? {});
    },
    limit: (agent, limit) => {
      const seen = limits.get(agent) ?? new Map<string, SeenLimit>();
      limits.set(agent, seen.set(limit.window ?? "", { ...limit, seenAt: now() }));
      around.notify({ kind: "limits", agent, limits: limitsOf(agent) });
    },
    notify: (notice) => {
      for (const listener of listeners) {
        try {
          listener(notice);
        } catch (error) {
          log(`A listener failed: ${error instanceof Error ? error.message : "unknown"}`);
        }
      }
    },
  };

  for (const session of await store.sessions()) {
    workers.set(session.id, new SessionWorker(around, session));
  }
  for (const worker of workers.values()) worker.open();

  const find = (id: SessionId): SessionWorker => {
    const worker = workers.get(id);
    if (worker === undefined) throw new RequestError("not-found");
    return worker;
  };

  const earlier = async (requestId: RequestId) => {
    const receipt = await store.receipt(requestId);
    return receipt && { fingerprint: receipt.fingerprint, reply: Promise.resolve(receipt.reply) };
  };

  /**
   * Does a change once for each request id. A repeat gets the same reply, also
   * while the first is still being done and after a restart. One that failed
   * is not remembered, so it can be tried again with the same id.
   */
  const once = async <Reply>(
    name: RunnerRequest,
    output: z.ZodType<Reply>,
    input: { readonly requestId: RequestId },
    change: (asked: Asked) => Promise<Reply>,
  ): Promise<Reply> => {
    const { requestId } = input;
    const asked = { requestId, fingerprint: fingerprint(name, input) };
    // Asked twice, because the same request may have begun while the store was read.
    const done = running.get(requestId) ?? (await earlier(requestId)) ?? running.get(requestId);
    if (done !== undefined) {
      if (done.fingerprint !== asked.fingerprint) throw new RequestError("request-id-reused");
      return output.parse(await done.reply);
    }
    const reply = change(asked);
    running.set(requestId, { fingerprint: asked.fingerprint, reply });
    try {
      return await reply;
    } finally {
      running.delete(requestId);
    }
  };

  const requests: Requests = {
    "runner.info": () =>
      Promise.resolve({
        protocol: PROTOCOL_VERSION,
        personId: person,
        agents: [...agents.values()].map((agent) => {
          const { id, program, version } = agent.info();
          const can = new Map(Object.entries(agent.capabilities()));
          const abilities = Object.keys(ABILITIES).filter((ability) => can.get(ability) === true);
          return { id, program, version, abilities, limits: limitsOf(id) };
        }),
      }),

    "session.create": (input) =>
      once("session.create", LOOPBACK["session.create"].output, input, async (asked) => {
        if (!agents.has(input.agent)) throw new RequestError("agent-missing");
        if (!isAbsolute(input.folder) || !(await isFolder(input.folder))) {
          throw new RequestError("folder-missing");
        }
        const time = now();
        const worker = new SessionWorker(around, {
          id: newId("session", time),
          title: input.title ?? titleFrom(input.prompt),
          state: "active",
          agent: input.agent,
          folder: input.folder,
          permissions: input.permissions,
          createdAt: time,
          updatedAt: time,
          lastSeq: 0,
          asks: [],
        });
        // Found by others only once it is saved.
        const reply = await worker.create(asked, input.prompt);
        workers.set(worker.session.id, worker);
        return reply;
      }),
    "session.list": () =>
      Promise.resolve({
        sessions: [...workers.values()]
          .map((worker) => shown(worker.session))
          .toSorted((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1)),
      }),
    "session.get": async ({ sessionId }) => {
      const worker = find(sessionId);
      return worker.look(async () => ({
        session: shown(worker.session),
        queue: [...(await store.queue(sessionId))],
      }));
    },
    "session.events": async ({ sessionId, after, limit }) => {
      find(sessionId);
      const events = await store.events(sessionId, after, limit + 1);
      return { events: events.slice(0, limit), more: events.length > limit };
    },
    "session.rename": (input) =>
      once("session.rename", LOOPBACK["session.rename"].output, input, (asked) =>
        find(input.sessionId).rename(asked, input.title),
      ),
    "session.set-permissions": (input) =>
      once("session.set-permissions", LOOPBACK["session.set-permissions"].output, input, (asked) =>
        find(input.sessionId).setPermissions(asked, input.permissions),
      ),
    "session.archive": (input) =>
      once("session.archive", LOOPBACK["session.archive"].output, input, (asked) =>
        find(input.sessionId).setState(asked, "archived"),
      ),
    "session.restore": (input) =>
      once("session.restore", LOOPBACK["session.restore"].output, input, (asked) =>
        find(input.sessionId).setState(asked, "active"),
      ),

    "prompt.send": (input) =>
      once("prompt.send", LOOPBACK["prompt.send"].output, input, (asked) =>
        find(input.sessionId).send(asked, input.text),
      ),
    "prompt.change": (input) =>
      once("prompt.change", LOOPBACK["prompt.change"].output, input, (asked) =>
        find(input.sessionId).changePrompt(asked, input.promptId, input.text),
      ),
    "prompt.remove": (input) =>
      once("prompt.remove", LOOPBACK["prompt.remove"].output, input, (asked) =>
        find(input.sessionId).removePrompt(asked, input.promptId),
      ),

    "turn.stop": (input) =>
      once("turn.stop", LOOPBACK["turn.stop"].output, input, (asked) =>
        find(input.sessionId).stopTurn(asked),
      ),
    "turn.resume": (input) =>
      once("turn.resume", LOOPBACK["turn.resume"].output, input, (asked) =>
        find(input.sessionId).resume(asked),
      ),
    "subagent.stop": (input) =>
      once("subagent.stop", LOOPBACK["subagent.stop"].output, input, (asked) =>
        find(input.sessionId).stopHelper(asked, input.subagentId),
      ),

    "permission.answer": (input) =>
      once("permission.answer", LOOPBACK["permission.answer"].output, input, (asked) => {
        const { answering: requestId, answer, reason, input: instead } = input;
        return find(input.sessionId).answer(
          asked,
          "permission.request",
          {
            type: "permission.answered",
            body: { requestId, answer, ...given({ reason, input: instead }) },
            author: you,
          },
          answer === "allow"
            ? { kind: "allow", ...given({ input: instead }) }
            : { kind: "deny", reason: reason ?? NO },
        );
      }),
    "plan.answer": (input) =>
      once("plan.answer", LOOPBACK["plan.answer"].output, input, (asked) => {
        const { answering: requestId, answer, reason } = input;
        return find(input.sessionId).answer(
          asked,
          "plan.proposed",
          {
            type: "plan.answered",
            body: { requestId, answer, ...given({ reason }) },
            author: you,
          },
          answer === "approve" ? { kind: "allow" } : { kind: "deny", reason: reason ?? NO },
        );
      }),
    "question.answer": (input) =>
      once("question.answer", LOOPBACK["question.answer"].output, input, (asked) => {
        const { answering: requestId, answers } = input;
        return find(input.sessionId).answer(
          asked,
          "question.asked",
          { type: "question.answered", body: { requestId, answers }, author: you },
          { kind: "answers", answers },
        );
      }),
    "server.answer": (input) =>
      once("server.answer", LOOPBACK["server.answer"].output, input, (asked) => {
        const { answering: requestId, answers } = input;
        return find(input.sessionId).answer(
          asked,
          "server.asked",
          {
            type: "server.answered",
            body: { requestId, ...given({ answers }) },
            author: you,
          },
          { kind: "answers", ...given({ answers }) },
        );
      }),
  };

  return {
    requests,
    watch: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    stop: async () => {
      const results = await Promise.allSettled([...workers.values()].map((one) => one.close()));
      for (const result of results) {
        if (result.status === "rejected") log("A session could not be put to rest.");
      }
    },
  };
}

/** What the agent is told when a person says no and not why. */
const NO = "The person said no.";

/** Leaves out the fields that have no value. */
function given<Fields extends object>(
  fields: Fields,
): { [Name in keyof Fields]?: Exclude<Fields[Name], undefined> };
function given(fields: object): object {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}
