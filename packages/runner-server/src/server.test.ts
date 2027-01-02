import { once } from "node:events";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { request } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";

import { envelope, newId, readRunnerMessage, Envelope } from "@atelier/protocol";
import type { ClientMessage, EventRecord, RunnerMessage, SessionId } from "@atelier/protocol";
import { startRunner } from "@atelier/runner";
import type { Runner } from "@atelier/runner";
import { scriptedAgent } from "@atelier/runner-testing";
import type { ScriptedAgent } from "@atelier/runner-testing";
import { memoryStore } from "@atelier/store-testing";
import { TRPCClientError, createTRPCClient, httpBatchLink } from "@trpc/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";

import { TICKET_MS } from "./gate.ts";
import type { LoopbackRouter } from "./router.ts";
import { serveRunner } from "./server.ts";
import type { LoopbackServer } from "./server.ts";

const WINDOW = "atelier://app";

let folder: string;
let agent: ScriptedAgent;
let runner: Runner;
let server: LoopbackServer;
let time: number;
let refusals: string[];
let log: string[];
const open: WebSocket[] = [];

beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), "atelier-server-")));
  agent = scriptedAgent();
  runner = await startRunner({ store: memoryStore(), agents: [agent.adapter] });
  time = 1_000_000;
  refusals = [];
  log = [];
  server = await serveRunner({
    runner,
    origins: [WINDOW],
    now: () => time,
    log: (line) => log.push(line),
    onRefused: (why) => refusals.push(why),
  });
});

afterEach(async () => {
  for (const socket of open.splice(0)) socket.terminate();
  await server.close();
  await runner.stop();
  await rm(folder, { recursive: true });
});

/** A plain HTTP request, because `fetch` does not let a test choose its Host or Origin. */
function ask(
  path: string,
  headers: Record<string, string> = {},
  options: { method?: string; body?: string; host?: string } = {},
): Promise<{ status: number; headers: NodeJS.Dict<string | string[]>; text: string }> {
  return new Promise((resolve, reject) => {
    const sent = request(
      {
        host: options.host ?? "127.0.0.1",
        port: server.port,
        path,
        method: options.method ?? "GET",
        headers,
      },
      (reply) => {
        let text = "";
        reply.setEncoding("utf8");
        reply.on("data", (part: string) => (text += part));
        reply.on("end", () => {
          resolve({ status: reply.statusCode ?? 0, headers: reply.headers, text });
        });
      },
    );
    sent.on("error", reject);
    sent.end(options.body);
  });
}

function bearer(secret = server.secret): Record<string, string> {
  return { authorization: `Bearer ${secret}` };
}

function client(headers: Record<string, string> = bearer()) {
  return createTRPCClient<LoopbackRouter>({
    links: [httpBatchLink({ url: `http://127.0.0.1:${server.port}/trpc`, headers })],
  });
}

const LIST = "/trpc/session.list?input=%7B%7D";

/** A socket, or the status it was turned away with. */
async function connect(
  ticket: string | undefined,
  headers: Record<string, string> = { origin: WINDOW },
  path = "/socket",
): Promise<WebSocket | number> {
  const query = ticket === undefined ? "" : `?ticket=${ticket}`;
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}${path}${query}`, { headers });
  open.push(socket);
  return new Promise((resolve) => {
    socket.on("open", () => {
      resolve(socket);
    });
    socket.on("unexpected-response", (_, reply) => {
      resolve(reply.statusCode ?? 0);
    });
    socket.on("error", () => undefined);
  });
}

async function newTicket(): Promise<string> {
  return (await client().socket.ticket.mutate({})).ticket;
}

/** A client that has said hello, with everything it was sent. */
async function talk() {
  const socket = await connect(await newTicket());
  if (typeof socket === "number") throw new Error(`Turned away: ${socket}`);
  const received: RunnerMessage[] = [];
  socket.on("message", (data: Buffer) => {
    const message = readRunnerMessage(Envelope.parse(JSON.parse(data.toString())));
    if (message !== undefined) received.push(message);
  });
  const say = (message: ClientMessage): string => {
    const id = newId("message");
    socket.send(JSON.stringify(envelope(id, message.type, message.body)));
    return id;
  };
  const until = (type: RunnerMessage["type"], count = 1) =>
    vi.waitFor(
      () => {
        expect(received.filter((message) => message.type === type)).toHaveLength(count);
      },
      { interval: 2, timeout: 3000 },
    );
  const events = (): EventRecord[] =>
    received.flatMap((message) => (message.type === "session.events" ? message.body.events : []));
  say({ type: "hello", body: { oldest: 1, newest: 1 } });
  await until("welcome");
  return { socket, received, say, until, events };
}

async function create(prompt?: string): Promise<SessionId> {
  const { session } = await client().session.create.mutate({
    requestId: newId("request"),
    folder,
    agent: "scripted",
    ...(prompt === undefined ? {} : { prompt }),
  });
  return session.id;
}

describe("the app", () => {
  it("can use every part of the contract", async () => {
    const sessionId = await create("Build it.");
    const { sessions } = await client().session.list.query({});

    expect(sessions.map((session) => session.id)).toEqual([sessionId]);
    expect((await client().runner.info.query({})).agents[0]?.id).toBe("scripted");
    const page = await client().session.events.query({ sessionId });
    expect(page.events[0]?.type).toBe("session.created");
  });

  it("is told what went wrong by a code, and never more than that", async () => {
    const missing = client().session.get.query({ sessionId: newId("session") });
    await expect(missing).rejects.toBeInstanceOf(TRPCClientError);
    await expect(missing).rejects.toMatchObject({ data: { error: { code: "not-found" } } });

    const wrong = await ask("/trpc/session.get?input=%7B%22sessionId%22%3A1%7D", bearer());
    expect(wrong.status).toBe(400);
    expect(wrong.text).toContain("bad-request");
    expect(wrong.text).not.toContain("stack");
    const nothing = await ask("/trpc/session.paint", bearer());
    expect(nothing.text).toContain("bad-request");
  });

  it("does not tell what an unexpected error said", async () => {
    vi.spyOn(runner.requests, "session.list").mockRejectedValue(new Error("/home/someone/x"));
    const reply = await ask(LIST, bearer());

    expect(reply.status).toBe(500);
    expect(reply.text).toContain('"code":"internal"');
    expect(reply.text).not.toContain("someone");
  });

  it("may read the answers in its own window", async () => {
    const before = await ask(
      LIST,
      { origin: WINDOW, "access-control-request-headers": "authorization" },
      { method: "OPTIONS" },
    );
    expect(before.status).toBe(204);
    expect(before.headers).toMatchObject({
      "access-control-allow-origin": WINDOW,
      "access-control-allow-headers": "authorization, content-type",
    });

    const reply = await ask(LIST, { ...bearer(), origin: WINDOW });
    expect(reply.status).toBe(200);
    expect(reply.headers).toMatchObject({
      "access-control-allow-origin": WINDOW,
      "cache-control": "no-store",
    });
  });
});

describe("a web page", () => {
  const PAGES = ["https://evil.example", "http://localhost:3000", "null", "atelier://app.evil"];

  it.each(PAGES)("at %s is refused, even with the secret", async (origin) => {
    const reply = await ask(LIST, { ...bearer(), origin });
    const before = await ask(LIST, { origin }, { method: "OPTIONS" });

    expect([reply.status, before.status]).toEqual([403, 403]);
    expect(reply.headers).not.toHaveProperty("access-control-allow-origin");
    expect(before.headers).not.toHaveProperty("access-control-allow-origin");
    expect(await connect(await newTicket(), { origin })).toBe(403);
    expect(refusals).toEqual(["origin", "origin", "origin"]);
  });

  it("whose name points at this computer is refused", async () => {
    for (const host of ["evil.example", `evil.example:${server.port}`, "127.0.0.1", "localhost"]) {
      expect((await ask(LIST, { ...bearer(), host })).status).toBe(403);
      expect(await connect(await newTicket(), { origin: WINDOW, host })).toBe(403);
    }
  });

  it("cannot send a form or load an address as an image", async () => {
    const form = await ask(
      "/trpc/session.create",
      { "content-type": "text/plain" },
      { method: "POST", body: "{}" },
    );

    expect(form.status).toBe(401);
    expect((await ask(LIST)).status).toBe(401);
    expect((await client().session.list.query({})).sessions).toEqual([]);
  });
});

describe("another program", () => {
  it("is refused without the secret, for every address", async () => {
    for (const path of [LIST, "/", "/socket", "/trpc/runner.info", "/nothing"]) {
      const reply = await ask(path);
      expect([reply.status, reply.text]).toEqual([401, ""]);
    }
  });

  it("is refused with a secret that is nearly right", async () => {
    const { secret } = server;
    const tries = [
      secret.slice(0, -1),
      `${secret}x`,
      secret.toUpperCase(),
      "",
      `${secret} ${secret}`,
    ];
    for (const attempt of tries) expect((await ask(LIST, bearer(attempt))).status).toBe(401);
    expect((await ask(LIST, { authorization: secret })).status).toBe(401);
    expect((await ask(`${LIST}&secret=${secret}`)).status).toBe(401);
    expect(JSON.stringify(log)).not.toContain(secret);
  });

  it("is refused before what it sends is read", async () => {
    const body = "x".repeat(20 * 1024 * 1024);
    // Either it reads the refusal, or the connection closed while it was still sending.
    const status = await ask("/trpc/prompt.send", {}, { method: "POST", body }).then(
      (reply) => reply.status,
      () => 401,
    );

    expect(status).toBe(401);
  });

  it("cannot reach the port from another address of this computer", async () => {
    const addresses = Object.values(networkInterfaces())
      .flatMap((list) => list ?? [])
      .filter((entry) => !entry.internal && entry.family === "IPv4");
    for (const { address } of addresses) {
      await expect(ask(LIST, bearer(), { host: address })).rejects.toThrow(/ECONNREFUSED/);
    }
  });

  it("gets another port and another secret each time", async () => {
    const second = await serveRunner({ runner, origins: [WINDOW] });

    expect(second.port).not.toBe(server.port);
    expect(second.secret).not.toBe(server.secret);
    expect(server.secret).toHaveLength(43);
    await second.close();
  });
});

describe("a ticket", () => {
  it("opens one socket", async () => {
    const one = await newTicket();

    expect(await connect(one)).toBeInstanceOf(WebSocket);
    expect(await connect(one)).toBe(403);
  });

  it("expires", async () => {
    const one = await newTicket();
    const two = await newTicket();
    time += TICKET_MS - 1;
    expect(await connect(one)).toBeInstanceOf(WebSocket);
    time += 1;
    expect(await connect(two)).toBe(403);
  });

  it("is needed, and nothing else will do", async () => {
    expect(await connect(undefined)).toBe(403);
    expect(await connect("")).toBe(403);
    expect(await connect(server.secret)).toBe(403);
    expect(await connect(undefined, { ...bearer(), origin: WINDOW })).toBe(403);
    expect(await connect(await newTicket(), { origin: WINDOW }, "/other")).toBe(404);
  });

  it("does not open the rest of the server", async () => {
    expect((await ask(LIST, bearer(await newTicket()))).status).toBe(401);
  });
});

describe("the stream", () => {
  it("sends what was saved, then what happens, with nothing twice", async () => {
    const sessionId = await create("Build it.");
    const { say, until, events } = await talk();
    say({ type: "session.follow", body: { sessionId } });
    await until("session.current");
    agent.program.begin();
    for (let count = 0; count < 50; count += 1) {
      agent.program.emit({ type: "message", messageId: "m", text: String(count) });
    }
    agent.program.end();
    await vi.waitFor(() => {
      expect(events().at(-1)?.type).toBe("turn.ended");
    });

    expect(events().map((event) => event.seq)).toEqual(events().map((_, index) => index + 1));
  });

  it("has no gap when someone follows in the middle of a busy turn", async () => {
    const sessionId = await create("Build it.");
    await vi.waitFor(() => agent.program.begin());
    const talks = await Promise.all([talk(), talk(), talk()]);
    for (let count = 0; count < 600; count += 1) {
      agent.program.emit({ type: "message", messageId: "m", text: String(count) });
      const talker = count % 200 === 50 ? talks[Math.floor(count / 200)] : undefined;
      talker?.say({ type: "session.follow", body: { sessionId } });
      if (count % 20 === 0) await new Promise((resolve) => setImmediate(resolve));
    }
    agent.program.end();

    for (const { events } of talks) {
      await vi.waitFor(() => {
        expect(events().at(-1)?.type).toBe("turn.ended");
      });
      expect(events().map((event) => event.seq)).toEqual(
        Array.from({ length: 605 }, (_, index) => index + 1),
      );
    }
  });

  it("carries on from the event a client holds", async () => {
    const sessionId = await create("Build it.");
    const { events: all } = await client().session.events.query({ sessionId });
    const held = all[1];
    if (held === undefined) throw new Error("There is no second event.");
    const { say, until, events, received } = await talk();
    say({
      type: "session.follow",
      body: { sessionId, after: { seq: held.seq, id: held.id } },
    });
    await until("session.current");

    expect(events()[0]?.seq).toBe(3);
    expect(received.map((message) => message.type)).not.toContain("session.reset");
  });

  it.each([2, 900])("starts again when event %i is not the one it holds", async (seq) => {
    const sessionId = await create("Build it.");
    const { say, until, events } = await talk();
    say({ type: "session.follow", body: { sessionId, after: { seq, id: newId("event") } } });
    await until("session.reset");
    await until("session.current");

    expect(events()[0]?.seq).toBe(1);
  });

  it("sends output only to who has the step open", async () => {
    const sessionId = await create("Build it.");
    await vi.waitFor(() => agent.program.begin());
    const [looking, other] = await Promise.all([talk(), talk()]);
    for (const { say, until } of [looking, other]) {
      say({ type: "session.follow", body: { sessionId } });
      await until("session.current");
    }
    looking.say({ type: "step.open", body: { sessionId, toolCallId: "c1" } });
    looking.say({ type: "session.leave", body: { sessionId: newId("session") } });
    await client().session.list.query({});
    await vi.waitFor(() => {
      agent.program.emit({ type: "tool.output", toolCallId: "c1", text: "." });
      expect(looking.received.at(-1)?.type).toBe("session.live");
    });
    agent.program.end();
    await vi.waitFor(() => {
      expect(other.events().at(-1)?.type).toBe("turn.ended");
    });

    expect(other.received.map((message) => message.type)).not.toContain("session.live");
  });

  it("tells everyone when a session's row changes, and not for every event", async () => {
    const { received } = await talk();
    await create("Build it.");
    await vi.waitFor(() => agent.program.begin());
    agent.program.emit({ type: "message", messageId: "m", text: "Hm." });
    agent.program.end();
    const activities = () =>
      received.flatMap((message) =>
        message.type === "session.changed" ? [message.body.session.activity] : [],
      );
    await vi.waitFor(() => {
      expect(activities()).toEqual(["idle", "working", "idle"]);
    });
  });

  it("tells the app about the person's plan, and saves none of it", async () => {
    const { until, received } = await talk();
    const sessionId = await create("Build it.");
    await vi.waitFor(() => agent.program.begin());
    agent.program.emit({ type: "rate-limit", status: "warning", window: "weekly", used: 0.9 });
    await until("agent.limits");

    expect(received.at(-1)?.body).toMatchObject({
      agent: "scripted",
      limits: [{ status: "warning", window: "weekly", used: 0.9 }],
    });
    const { events } = await client().session.events.query({ sessionId });
    expect(JSON.stringify(events)).not.toContain("weekly");
  });

  it("loses nothing when a client reads slowly", async () => {
    const sessionId = await create("Build it.");
    await vi.waitFor(() => agent.program.begin());
    const { socket, say, until, events } = await talk();
    say({ type: "session.follow", body: { sessionId } });
    await until("session.current");
    socket.pause();
    const text = "x".repeat(200_000);
    for (let count = 0; count < 150; count += 1) {
      agent.program.emit({ type: "message", messageId: "m", text });
    }
    agent.program.end();
    await vi.waitFor(async () => {
      const { sessions } = await client().session.list.query({});
      expect(sessions[0]?.activity).toBe("idle");
    });
    socket.resume();
    await vi.waitFor(
      () => {
        expect(events().at(-1)?.type).toBe("turn.ended");
      },
      { timeout: 5000 },
    );

    expect(events().map((event) => event.seq)).toEqual(events().map((_, index) => index + 1));
  });

  it("answers a message that is wrong, and carries on", async () => {
    const { socket, say, until, received } = await talk();
    socket.send("not json");
    await until("error");
    const id = say({ type: "session.follow", body: { sessionId: newId("session") } });
    await until("error", 2);

    expect(received.filter((message) => message.type === "error")).toMatchObject([
      { body: { error: { code: "bad-request" } } },
      { body: { replyTo: id, error: { code: "not-found" } } },
    ]);
  });

  it("says nothing before hello, and closes when there is no version in common", async () => {
    const socket = await connect(await newTicket());
    if (typeof socket === "number") throw new Error("Turned away.");
    const first = once(socket, "message");
    socket.send(JSON.stringify(envelope("1", "session.follow", { sessionId: await create() })));
    expect(String((await first)[0])).toContain("Say hello first");

    const closed = once(socket, "close");
    socket.send(JSON.stringify(envelope("2", "hello", { oldest: 90, newest: 99 })));
    expect((await closed)[0]).toBe(4001);
  });
});
