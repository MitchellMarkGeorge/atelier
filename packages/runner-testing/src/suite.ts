import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { RequestError, newId, readEvent } from "@atelier/protocol";
import type { LoopbackRequest, SessionEvent, SessionId } from "@atelier/protocol";
import { startRunner } from "@atelier/runner";
import type { Change, Notice, Runner, RunnerOptions, Store } from "@atelier/runner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { scriptedAgent } from "./agent.ts";
import type { ScriptedAgent } from "./agent.ts";

/** Somewhere a store can be opened again and again, as after a restart. */
interface Place {
  open(): Promise<Store>;
  remove(): Promise<void>;
}

const ask = {
  type: "permission.request" as const,
  requestId: "ask-1",
  tool: "shell",
  input: { command: "make" },
};

/** What every change to a session starts with. */
function change(sessionId: SessionId) {
  return { requestId: newId("request"), sessionId };
}

function allow(sessionId: SessionId) {
  return { ...change(sessionId), answering: "ask-1", answer: "allow" as const };
}

function guard() {
  return Promise.resolve("allow" as const);
}

/** Tries `check` until it passes. */
function waitFor<Result>(check: () => Result | Promise<Result>): Promise<Result> {
  return vi.waitFor(check, { interval: 2, timeout: 2000 });
}

/** What a runner must do, whatever keeps its sessions. */
export function runnerTests(name: string, make: () => Promise<Place>): void {
  describe(`a runner on ${name}`, () => {
    let place: Place;
    let folder: string;
    let store: Store;
    let agent: ScriptedAgent;
    let runner: Runner;
    let notices: Notice[];
    let log: string[];
    /** How many more changes can be saved. At 0 the disk is full. */
    let room: number;

    const start = async (more: Partial<RunnerOptions> = {}): Promise<void> => {
      const opened = await place.open();
      store = {
        ...opened,
        commit: (next: Change) => {
          room -= 1;
          return room < 0 ? Promise.reject(new Error("The disk is full.")) : opened.commit(next);
        },
      };
      runner = await startRunner({
        store,
        agents: [agent.adapter],
        log: (line) => log.push(line),
        ...more,
      });
      runner.watch((notice) => notices.push(notice));
    };

    /** As after a power cut: the old runner is never heard again, and the agent's program is gone. */
    const crash = async (): Promise<void> => {
      await store.close();
      await start();
    };

    beforeEach(async () => {
      place = await make();
      folder = await realpath(await mkdtemp(join(tmpdir(), "atelier-runner-")));
      agent = scriptedAgent();
      notices = [];
      log = [];
      room = Infinity;
      await start();
    });

    afterEach(async () => {
      vi.useRealTimers();
      await runner.stop();
      await store.close();
      await place.remove();
      await rm(folder, { recursive: true });
    });

    const create = async (
      input: Partial<LoopbackRequest<"session.create">> = {},
    ): Promise<SessionId> => {
      const { session } = await runner.requests["session.create"]({
        requestId: newId("request"),
        folder,
        agent: "scripted",
        permissions: "ask",
        ...input,
      });
      return session.id;
    };
    const send = (sessionId: SessionId, text: string) =>
      runner.requests["prompt.send"]({ ...change(sessionId), text });
    const look = (sessionId: SessionId) => runner.requests["session.get"]({ sessionId });
    const events = async (sessionId: SessionId): Promise<SessionEvent[]> =>
      (await store.events(sessionId, 0, 1000)).flatMap((record) => readEvent(record) ?? []);
    const types = async (sessionId: SessionId) =>
      (await events(sessionId)).map((event) => event.type);
    const last = async (sessionId: SessionId) => (await events(sessionId)).at(-1);

    /** Waits until the agent was started `programs` times and the newest has this many prompts. */
    const prompted = (programs: number, prompts = 1) =>
      waitFor(() => {
        expect(agent.programs).toHaveLength(programs);
        expect(agent.program.prompts).toHaveLength(prompts);
      });
    const becomes = (sessionId: SessionId, activity: string) =>
      waitFor(async () => {
        expect((await look(sessionId)).session.activity).toBe(activity);
      });
    /** A session whose agent is at work on `Build it.` */
    const working = async (): Promise<SessionId> => {
      const sessionId = await create({ prompt: "Build it." });
      await prompted(1);
      agent.program.begin();
      await waitFor(async () => {
        expect((await last(sessionId))?.type).toBe("agent.started");
      });
      return sessionId;
    };

    describe("a turn", () => {
      it("is saved from the first prompt to its end, in order", async () => {
        const sessionId = await working();
        agent.program.emit(
          { type: "reasoning", messageId: "m1", summary: "Hm." },
          { type: "tool.call", toolCallId: "c1", tool: "shell", input: { command: "make" } },
          { type: "tool.result", toolCallId: "c1", failed: false, output: "ok" },
          { type: "message", messageId: "m2", text: "Done." },
        );
        agent.program.end();
        await becomes(sessionId, "idle");

        const saved = await events(sessionId);
        expect(saved.map((event) => event.type)).toEqual([
          "session.created",
          "prompt.queued",
          "turn.started",
          "agent.started",
          "reasoning",
          "tool.call",
          "tool.result",
          "message",
          "turn.ended",
        ]);
        expect(saved.map((event) => event.seq)).toEqual(saved.map((_, index) => index + 1));
        expect(new Set(saved.slice(2).map((event) => event.turnId)).size).toBe(1);
        expect(saved.slice(0, 2).map((event) => event.turnId)).toEqual([undefined, undefined]);
        expect(saved.map((event) => event.author.kind)).toEqual([
          "person",
          "person",
          "atelier",
          ...Array.from({ length: 6 }, () => "agent"),
        ]);
        expect(agent.program.options).toMatchObject({ folder, permissions: "ask" });
        expect(agent.program.prompts).toEqual(["Build it."]);
      });

      it("keeps the folder and the agent's own id out of every event", async () => {
        const sessionId = await working();
        const text = JSON.stringify(await events(sessionId));

        expect(text).not.toContain(folder);
        expect(text).not.toContain("conversation-1");
        expect((await look(sessionId)).session.folder).toBe(folder);
      });

      it("is saved before anyone is told and before the agent is", async () => {
        const seen: Array<Promise<boolean>> = [];
        agent.onPrompt = () => {
          const [session] = notices.flatMap((n) => (n.kind === "saved" ? [n.session] : []));
          if (session === undefined) throw new Error("Nobody was told.");
          seen.push(
            store.events(session.id, 0, 100).then((all) => all.at(-1)?.type === "turn.started"),
          );
        };
        await create({ prompt: "Build it." });
        await prompted(1);

        expect(await Promise.all(seen)).toEqual([true]);
      });

      it("shows output while it runs, and saves only the result", async () => {
        const sessionId = await working();
        agent.program.emit({ type: "tool.output", toolCallId: "c1", text: "half" });
        await waitFor(() => {
          expect(notices.at(-1)).toMatchObject({ kind: "live", event: { text: "half" } });
        });

        expect(await types(sessionId)).not.toContain("tool.output");
      });

      it("keeps the start and the end of a very long output", async () => {
        const sessionId = await working();
        const output = `first${"x".repeat(1_000_000)}last`;
        agent.program.emit({ type: "tool.result", toolCallId: "c1", failed: false, output });
        await waitFor(async () => {
          expect((await last(sessionId))?.type).toBe("tool.result");
        });
        const event = await last(sessionId);
        if (event?.type !== "tool.result") throw new Error("It is not a result.");

        expect(event.body.output.length).toBeLessThan(70_000);
        expect(event.body.output).toMatch(/^first[^]*last$/);
        expect(event.body.omitted).toBe(output.length - 64_000);
      });

      it("leaves out an event it cannot save, and goes on", async () => {
        const sessionId = await working();
        agent.program.emit(
          { type: "message", messageId: "", text: "A message needs an id." },
          { type: "message", messageId: "m1", text: "Good." },
        );
        agent.program.end();
        await becomes(sessionId, "idle");

        expect((await types(sessionId)).slice(-2)).toEqual(["message", "turn.ended"]);
        expect(log.join()).toMatch(/message/);
      });
    });

    describe("the queue", () => {
      it("gives the agent one prompt at a time, in order, in the same program", async () => {
        const sessionId = await working();
        await send(sessionId, "Test it.");
        await send(sessionId, "Ship it.");

        expect((await look(sessionId)).queue.map((prompt) => prompt.text)).toEqual([
          "Test it.",
          "Ship it.",
        ]);
        expect(agent.program.prompts).toEqual(["Build it."]);
        agent.program.end();
        await prompted(1, 2);
        expect((await look(sessionId)).queue.map((prompt) => prompt.text)).toEqual(["Ship it."]);
        agent.program.end();
        await prompted(1, 3);
        expect(agent.program.prompts).toEqual(["Build it.", "Test it.", "Ship it."]);
      });

      it("lets a waiting prompt be changed and removed, and not one the agent has", async () => {
        const sessionId = await working();
        const first = await send(sessionId, "One");
        const second = await send(sessionId, "Two");
        const change1 = { ...change(sessionId), ...first, text: "1" };
        await runner.requests["prompt.change"](change1);
        await runner.requests["prompt.remove"]({ ...change(sessionId), ...second });
        agent.program.end();
        await prompted(1, 2);

        expect(agent.program.prompts[1]).toBe("1");
        await expect(
          runner.requests["prompt.change"]({ ...change(sessionId), ...first, text: "late" }),
        ).rejects.toMatchObject({ code: "prompt-started" });
        await expect(
          runner.requests["prompt.remove"]({ ...change(sessionId), ...second }),
        ).rejects.toMatchObject({ code: "not-found" });
      });

      it("waits after a turn that failed, until someone says go on", async () => {
        const sessionId = await working();
        await send(sessionId, "Test it.");
        agent.program.end("failed");
        await becomes(sessionId, "paused");
        expect(agent.program.prompts).toHaveLength(1);

        await runner.requests["turn.resume"](change(sessionId));
        await prompted(1, 2);
        expect(agent.program.prompts[1]).toBe("Test it.");
      });
    });

    describe("a request", () => {
      it("is done once, however often it is sent", async () => {
        const sessionId = await create();
        const input = { ...change(sessionId), text: "Build it." };
        const replies = await Promise.all([
          runner.requests["prompt.send"](input),
          runner.requests["prompt.send"](input),
        ]);
        await crash();
        replies.push(await runner.requests["prompt.send"](input));

        expect(new Set(replies.map((reply) => reply.promptId)).size).toBe(1);
        const queued = (await types(sessionId)).filter((type) => type === "prompt.queued");
        expect(queued).toHaveLength(1);
      });

      it("makes one session, however often it is sent", async () => {
        const requestId = newId("request");
        const ids = await Promise.all([create({ requestId }), create({ requestId })]);

        expect(ids[0]).toBe(ids[1]);
        expect((await runner.requests["session.list"]({})).sessions).toHaveLength(1);
      });

      it("is refused when its id was used for something else", async () => {
        const sessionId = await create();
        const input = { ...change(sessionId), text: "Build it." };
        await runner.requests["prompt.send"](input);

        await expect(
          runner.requests["prompt.send"]({ ...input, text: "Delete it." }),
        ).rejects.toMatchObject({ code: "request-id-reused" });
      });

      it("that could not be saved does nothing, and can be sent again", async () => {
        const sessionId = await create();
        const input = { ...change(sessionId), text: "Build it." };
        room = 0;
        await expect(runner.requests["prompt.send"](input)).rejects.toMatchObject({
          code: "storage-failed",
          retry: true,
        });
        expect(agent.programs).toHaveLength(0);

        room = Infinity;
        await runner.requests["prompt.send"](input);
        await prompted(1);
      });

      it("fails with a code", async () => {
        const nobody = newId("session");
        const sessionId = await create();

        await expect(look(nobody)).rejects.toThrow(RequestError);
        await expect(create({ folder: join(folder, "none") })).rejects.toMatchObject({
          code: "folder-missing",
        });
        await expect(create({ folder: "." })).rejects.toMatchObject({ code: "folder-missing" });
        await expect(create({ agent: "nobody" })).rejects.toMatchObject({ code: "agent-missing" });
        await expect(runner.requests["turn.stop"](change(sessionId))).rejects.toMatchObject({
          code: "nothing-running",
        });
        await expect(runner.requests["turn.resume"](change(sessionId))).rejects.toMatchObject({
          code: "not-paused",
        });
      });
    });

    describe("a question from the agent", () => {
      it("waits for a person, whose answer is saved and then given", async () => {
        const sessionId = await working();
        agent.program.emit(ask);
        await becomes(sessionId, "asking");
        await runner.requests["permission.answer"]({
          ...allow(sessionId),
          input: { command: "make -n" },
        });

        expect(agent.program.answers.get("ask-1")).toEqual({
          kind: "allow",
          input: { command: "make -n" },
        });
        expect(await last(sessionId)).toMatchObject({
          type: "permission.answered",
          body: { requestId: "ask-1", answer: "allow" },
          author: { kind: "person" },
        });
        expect((await look(sessionId)).session.activity).toBe("working");
        await expect(runner.requests["permission.answer"](allow(sessionId))).rejects.toMatchObject({
          code: "already-answered",
        });
      });

      it("can be a plan, a question or an MCP server's, each answered in its own way", async () => {
        const sessionId = await working();
        agent.program.emit(
          { type: "plan.proposed", requestId: "plan-1", plan: "1. Go" },
          {
            type: "question.asked",
            requestId: "question-1",
            questions: [{ question: "Which?", options: ["A", "B"] }],
          },
          { type: "server.asked", requestId: "server-1", server: "tickets", message: "Who?" },
        );
        await waitFor(async () => {
          expect((await last(sessionId))?.type).toBe("server.asked");
        });
        const base = () => change(sessionId);
        await runner.requests["plan.answer"]({
          ...base(),
          answering: "plan-1",
          answer: "deny",
          reason: "Later.",
        });
        await runner.requests["question.answer"]({
          ...base(),
          answering: "question-1",
          answers: { "Which?": "B" },
        });
        // Not the right kind of answer for what was asked.
        await expect(
          runner.requests["question.answer"]({ ...base(), answering: "server-1", answers: {} }),
        ).rejects.toMatchObject({ code: "already-answered" });
        await runner.requests["server.answer"]({ ...base(), answering: "server-1" });

        expect([...agent.program.answers]).toEqual([
          ["plan-1", { kind: "deny", reason: "Later." }],
          ["question-1", { "Which?": "B" }],
          ["server-1", undefined],
        ]);
      });

      it("is closed when the turn ends without an answer", async () => {
        const sessionId = await working();
        agent.program.emit(ask);
        agent.program.end();
        await becomes(sessionId, "idle");

        expect((await types(sessionId)).slice(-2)).toEqual(["request.closed", "turn.ended"]);
      });

      it("outlives a crash, and the answer is given once to the same question", async () => {
        const sessionId = await working();
        agent.program.emit(ask);
        await becomes(sessionId, "asking");
        await crash();
        await becomes(sessionId, "asking");
        // It waits for the person. Nothing is started until they answer.
        expect(agent.programs).toHaveLength(1);

        await runner.requests["permission.answer"](allow(sessionId));
        await prompted(2);
        expect(agent.program.options.resume).toBe("conversation-1");
        agent.program.emit({ ...ask, requestId: "ask-2" });
        await waitFor(() => {
          expect(agent.program.answers.get("ask-2")).toEqual({ kind: "allow" });
        });
        expect((await look(sessionId)).session.activity).toBe("working");

        agent.program.emit({ ...ask, requestId: "ask-3" });
        await becomes(sessionId, "asking");
        expect(agent.program.answers.has("ask-3")).toBe(false);
      });

      it("is asked again when it is not exactly the same after a crash", async () => {
        const sessionId = await working();
        agent.program.emit(ask);
        await becomes(sessionId, "asking");
        await crash();
        await runner.requests["permission.answer"](allow(sessionId));
        await prompted(2);
        agent.program.emit({ ...ask, requestId: "ask-2", input: { command: "make clean" } });
        await becomes(sessionId, "asking");

        expect(agent.program.answers.size).toBe(0);
      });

      it("is given up with the helper that asked it, and the turn carries on", async () => {
        const sessionId = await working();
        agent.program.emit({ ...ask, subagentId: "helper-1" });
        await becomes(sessionId, "asking");
        await crash();
        await prompted(2);

        expect((await types(sessionId)).slice(-2)).toEqual(["request.closed", "turn.resumed"]);
      });
    });

    describe("Stop", () => {
      it("stops the turn, and the next prompt starts", async () => {
        const sessionId = await working();
        agent.program.emit(ask);
        await becomes(sessionId, "asking");
        await send(sessionId, "Test it.");
        await runner.requests["turn.stop"](change(sessionId));
        expect(agent.program.interrupts).toBe(1);
        expect(agent.program.answers.get("ask-1")).toMatchObject({ kind: "deny" });
        agent.program.end("failed");
        await prompted(1, 2);

        const ended = (await events(sessionId)).find((event) => event.type === "turn.ended");
        expect(ended?.body).toMatchObject({ outcome: "interrupted" });
      });

      it("ends the agent's program when it does not stop by itself", async () => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        const sessionId = await create({ prompt: "Build it." });
        await vi.waitUntil(() => agent.programs[0]?.prompts.length === 1);
        await runner.requests["turn.stop"](change(sessionId));
        await vi.advanceTimersByTimeAsync(10_000);
        vi.useRealTimers();
        await becomes(sessionId, "idle");

        expect(agent.program.stopped).toBe(true);
        expect((await last(sessionId))?.body).toMatchObject({ outcome: "interrupted" });
      });

      it("stops one helper", async () => {
        const sessionId = await working();
        const stop = () =>
          runner.requests["subagent.stop"]({ ...change(sessionId), subagentId: "helper-1" });
        await expect(stop()).rejects.toMatchObject({ code: "nothing-running" });
        agent.program.emit({ type: "subagent.started", subagentId: "helper-1", description: "" });
        await waitFor(stop);

        expect(agent.program.helpersStopped).toEqual(["helper-1"]);
      });
    });

    describe("after a crash", () => {
      it("carries on in the same conversation", async () => {
        const sessionId = await working();
        await crash();
        await prompted(2);

        expect(agent.program.options.resume).toBe("conversation-1");
        expect(agent.program.prompts[0]).toMatch(/cut off/);
        expect(await last(sessionId)).toMatchObject({
          type: "turn.resumed",
          body: { reason: "crash", crashes: 1 },
        });
        agent.program.end();
        await becomes(sessionId, "idle");
      });

      it("sends the prompt again when the agent never began on it", async () => {
        await create({ prompt: "Build it." });
        await prompted(1);
        await crash();
        await prompted(2);

        expect(agent.program.prompts).toEqual(["Build it."]);
      });

      it("does the same when only the agent dies", async () => {
        const sessionId = await working();
        agent.program.die();
        await prompted(2);

        expect(agent.program.options.resume).toBe("conversation-1");
        expect((await types(sessionId)).includes("turn.ended")).toBe(false);
        // What it said is for the owner, and is gone once the turn is over.
        expect((await look(sessionId)).session.problem).toBe("It died.");
        expect(JSON.stringify(await events(sessionId))).not.toContain("It died.");
        agent.program.end();
        await becomes(sessionId, "idle");
        expect((await look(sessionId)).session).not.toHaveProperty("problem");
      });

      it("waits for a person after three in one turn, and gives it three more", async () => {
        const sessionId = await working();
        await crash();
        await prompted(2);
        agent.program.die();
        await prompted(3);
        await crash();
        await becomes(sessionId, "paused");
        await crash();
        await becomes(sessionId, "paused");

        expect(agent.programs).toHaveLength(3);
        expect(await last(sessionId)).toMatchObject({
          type: "turn.paused",
          body: { reason: "crashes", crashes: 3 },
        });
        await runner.requests["turn.resume"](change(sessionId));
        await prompted(4);
        agent.program.die();
        await prompted(5);
      });

      it("starts the next prompt when the person gives up a paused turn", async () => {
        const sessionId = await working();
        await send(sessionId, "Test it.");
        for (let count = 2; count <= 3; count += 1) {
          agent.program.die();
          await prompted(count);
        }
        agent.program.die();
        await becomes(sessionId, "paused");
        await runner.requests["turn.stop"](change(sessionId));
        await prompted(4);

        expect(agent.program.prompts).toEqual(["Test it."]);
      });

      it("does not carry on a turn that was being stopped", async () => {
        const sessionId = await working();
        await runner.requests["turn.stop"](change(sessionId));
        await crash();
        await becomes(sessionId, "idle");

        expect(agent.programs).toHaveLength(1);
        expect((await last(sessionId))?.body).toMatchObject({ outcome: "interrupted" });
      });

      it("starts a prompt that was saved and not yet taken", async () => {
        const sessionId = await create();
        room = 1;
        await send(sessionId, "Build it.");
        await waitFor(() => {
          expect(room).toBeLessThan(0);
        });
        expect(agent.programs).toHaveLength(0);

        room = Infinity;
        await crash();
        await prompted(1);
      });

      it("does not listen to a program from before", async () => {
        const sessionId = await working();
        const before = agent.program;
        before.die();
        await prompted(2);
        before.emit({ type: "message", messageId: "late", text: "Late." });
        agent.program.end();
        await becomes(sessionId, "idle");

        expect(await types(sessionId)).not.toContain("message");
      });
    });

    it("carries on after it was stopped on purpose, which is not a crash", async () => {
      const sessionId = await working();
      await runner.stop();
      expect(agent.program.stopped).toBe(true);
      await store.close();
      await start();
      await prompted(2);

      expect((await last(sessionId))?.body).toEqual({ reason: "restart", crashes: 0 });
    });

    it("stops the agent when its work cannot be saved", async () => {
      const sessionId = await working();
      room = 0;
      agent.program.emit({ type: "message", messageId: "m1", text: "Lost." });
      await becomes(sessionId, "paused");
      expect(agent.program.stopped).toBe(true);

      room = Infinity;
      await runner.requests["turn.resume"](change(sessionId));
      await prompted(2);
    });

    it("waits for a person when the agent cannot be started", async () => {
      agent.failStart = "It is not installed.";
      const sessionId = await create({ prompt: "Build it." });
      await becomes(sessionId, "paused");
      expect((await look(sessionId)).session.problem).toBe("It is not installed.");
      expect(JSON.stringify(await events(sessionId))).not.toContain("not installed");
      const [error, paused] = (await events(sessionId)).slice(-2);

      expect(error?.body).toMatchObject({ error: { code: "agent-failed" } });
      expect(paused?.body).toMatchObject({ reason: "agent-failed" });
      await runner.requests["turn.resume"](change(sessionId));
      await prompted(1);
      expect(agent.program.prompts).toEqual(["Build it."]);
    });

    it("says what is wrong when the folder is gone", async () => {
      const sessionId = await create();
      await rm(folder, { recursive: true });
      await send(sessionId, "Build it.");
      await becomes(sessionId, "paused");
      await expect.soft(events(sessionId)).resolves.toMatchObject({ length: 5 });
      await rm(folder, { recursive: true, force: true });
      folder = await realpath(await mkdtemp(join(tmpdir(), "atelier-runner-")));
    });

    it("puts a session away and brings it back without starting anything", async () => {
      const sessionId = await working();
      await send(sessionId, "Test it.");
      const { session } = await runner.requests["session.archive"](change(sessionId));
      expect(session).toMatchObject({ state: "archived", activity: "paused" });
      expect(agent.program.stopped).toBe(true);
      await expect(send(sessionId, "More.")).rejects.toMatchObject({ code: "session-archived" });
      await crash();
      const restored = await runner.requests["session.restore"](change(sessionId));

      expect(restored.session).toMatchObject({ state: "active", activity: "paused" });
      expect(agent.programs).toHaveLength(1);
      await runner.requests["turn.resume"](change(sessionId));
      await prompted(2);
      expect(agent.program.prompts).toEqual(["Test it."]);
    });

    it("passes on the rules it was given, each time it starts an agent", async () => {
      await runner.stop();
      await store.close();
      await start({
        rules: (session) => ({
          guard,
          closed: { folder: "/atelier", except: [session.folder] },
        }),
      });
      await create({ prompt: "Build it.", permissions: "plan" });
      await prompted(1);

      expect(agent.program.options).toEqual({
        folder,
        permissions: "plan",
        guard,
        closed: { folder: "/atelier", except: [folder] },
      });
    });

    it.each([
      ["ask", "ask"],
      ["edits", "edits"],
      ["commands", "edits"],
      ["plan", "plan"],
    ] as const)("keeps the mode %s as it was chosen, and never skips", async (mode, told) => {
      const sessionId = await create({ prompt: "Build it.", permissions: mode });
      await prompted(1);

      expect((await look(sessionId)).session.permissions).toBe(mode);
      expect(agent.program.options.permissions).toBe(told);
    });

    it("changes the mode of a running agent, from its next action on", async () => {
      const sessionId = await working();
      agent.program.emit(ask);
      await becomes(sessionId, "asking");
      const { session } = await runner.requests["session.set-permissions"]({
        ...change(sessionId),
        permissions: "edits",
      });

      expect(session).toMatchObject({ permissions: "edits", activity: "asking" });
      expect(agent.program.permissions).toEqual(["edits"]);
      expect(await last(sessionId)).toMatchObject({
        type: "session.permissions-changed",
        body: { permissions: "edits" },
        author: { kind: "person" },
      });
      await crash();
      await runner.requests["permission.answer"](allow(sessionId));
      await prompted(2);
      expect(agent.program.options.permissions).toBe("edits");
    });

    it("starts an agent again that does not take a new mode", async () => {
      const sessionId = await working();
      agent.program.refusePermissions = true;
      const before = agent.program;
      await runner.requests["session.set-permissions"]({
        ...change(sessionId),
        permissions: "plan",
      });
      await prompted(2);

      expect(before.stopped).toBe(true);
      expect(agent.program.options).toMatchObject({
        permissions: "plan",
        resume: "conversation-1",
      });
      expect((await last(sessionId))?.body).toEqual({ reason: "restart", crashes: 0 });
    });

    it("asks before each action once a plan is approved, and not when it is refused", async () => {
      const sessionId = await create({ prompt: "Build it.", permissions: "plan" });
      await prompted(1);
      const answer = async (requestId: string, decided: "approve" | "deny") => {
        agent.program.emit({ type: "plan.proposed", requestId, plan: "1. Go" });
        await becomes(sessionId, "asking");
        await runner.requests["plan.answer"]({
          ...change(sessionId),
          answering: requestId,
          answer: decided,
        });
        return (await look(sessionId)).session.permissions;
      };

      expect(await answer("plan-1", "deny")).toBe("plan");
      expect(await answer("plan-2", "approve")).toBe("ask");
      expect((await types(sessionId)).slice(-2)).toEqual([
        "plan.answered",
        "session.permissions-changed",
      ]);
      expect(agent.program.permissions).toEqual(["ask"]);
    });

    it("keeps the person's plan and costs out of the session", async () => {
      const sessionId = await working();
      const limit = { window: "five_hour", resetsAt: 1_798_902_000, used: 1 };
      agent.program.emit(
        { type: "rate-limit", status: "warning", ...limit },
        { type: "rate-limit", status: "rejected", ...limit },
        { type: "usage", inputTokens: 1, outputTokens: 2, costUsd: 0.5 },
      );
      agent.program.end("failed");
      await becomes(sessionId, "idle");
      const saved = (await events(sessionId)).slice(-2);

      expect(saved.map((event) => event.body)).toEqual([
        { inputTokens: 1, outputTokens: 2 },
        { outcome: "failed", limited: true },
      ]);
      const { agents } = await runner.requests["runner.info"]({});
      expect(agents[0]?.limits).toMatchObject([{ status: "rejected", ...limit }]);
      expect(notices.filter((notice) => notice.kind === "limits")).toHaveLength(2);
    });

    it("names a session after its first prompt", async () => {
      const title = async (prompt?: string) => {
        const id = await create(prompt === undefined ? {} : { prompt });
        return (await look(id)).session.title;
      };

      expect(await title()).toBe("New session");
      expect(await title("\n  Fix   the cart\nand more")).toBe("Fix the cart");
      expect(await title("word ".repeat(40))).toMatch(/^(?:word )+word…$/);
      const id = await create({ title: "Mine", prompt: "Fix the cart" });
      const renamed = await runner.requests["session.rename"]({ ...change(id), title: "Ours" });
      expect(renamed.session.title).toBe("Ours");
    });

    it("says who and what it is", async () => {
      const info = await runner.requests["runner.info"]({});
      await crash();

      expect(info.agents[0]).toMatchObject({ id: "scripted", version: "1.0.0" });
      expect(info.agents[0]?.abilities).toContain("resume");
      expect((await runner.requests["runner.info"]({})).personId).toBe(info.personId);
    });

    it("gives saved events a page at a time", async () => {
      const sessionId = await working();
      const page = await runner.requests["session.events"]({ sessionId, after: 1, limit: 2 });
      const rest = await runner.requests["session.events"]({ sessionId, after: 3, limit: 2 });

      expect(page.events.map((event) => event.seq)).toEqual([2, 3]);
      expect(page.more).toBe(true);
      expect(rest.events.map((event) => event.seq)).toEqual([4]);
      expect(rest.more).toBe(false);
    });
  });
}
