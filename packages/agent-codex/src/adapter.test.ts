import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import type { AgentSession, StartOptions } from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";
import { afterEach, describe, expect, it } from "vitest";

import { program, withStandIn } from "./testing/codex.ts";
import { obedient } from "./testing/obedient.ts";
import type { Brain, StandIn } from "./testing/stand-in.ts";

const exec = promisify(execFile);
const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).toReversed()) await cleanup();
});

async function repository(): Promise<string> {
  const folder = await realpath(await mkdtemp(join(tmpdir(), "atelier-codex-test-")));
  cleanups.push(() => rm(folder, { recursive: true, force: true }));
  await exec("git", ["-C", folder, "init", "--quiet"]);
  return folder;
}

/** A folder to keep Codex out of, with the session's own folder inside it. */
async function closedFolder() {
  const folder = await realpath(await mkdtemp(join(tmpdir(), "atelier-codex-closed-")));
  cleanups.push(() => rm(folder, { recursive: true, force: true }));
  const settings = join(folder, "settings.json");
  await writeFile(settings, "{}\n");
  const own = join(folder, "sessions", "own");
  await mkdir(own, { recursive: true });
  await exec("git", ["-C", own, "init", "--quiet"]);
  return { own, settings, closed: { folder, except: [own] } };
}

interface Driven {
  readonly session: AgentSession;
  readonly events: AgentEvent[];
  /** Sends a prompt and waits for the turn to end. */
  turn(prompt: string): Promise<Extract<AgentEvent, { type: "turn.ended" }>>;
  until(check: () => boolean): Promise<void>;
}

async function until(check: () => boolean): Promise<void> {
  const end = Date.now() + 30_000;
  while (!check()) {
    if (Date.now() > end) throw new Error("It did not happen in thirty seconds.");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function start(
  brain: Brain,
  options: StartOptions,
  onEvent?: (event: AgentEvent, session: AgentSession) => void,
): Promise<Driven> {
  const {
    adapter,
    model,
  }: { adapter: Awaited<ReturnType<typeof withStandIn>>["adapter"]; model: StandIn } =
    await withStandIn(brain);
  const session = await adapter.start(options);
  cleanups.push(async () => {
    await session.stop();
    await model.close();
  });
  const events: AgentEvent[] = [];
  session.onEvent((event) => {
    events.push(event);
    onEvent?.(event, session);
  });
  return {
    session,
    events,
    until,
    async turn(prompt) {
      const from = events.length;
      const ended = () =>
        events
          .slice(from)
          .find(
            (event): event is Extract<AgentEvent, { type: "turn.ended" }> =>
              event.type === "turn.ended",
          );
      session.prompt(prompt);
      await until(() => ended() !== undefined);
      const end = ended();
      if (end === undefined) throw new Error("The turn did not end.");
      return end;
    },
  };
}

const run = (command: string) =>
  `Run exactly this shell command and nothing else, then reply with only DONE: ${command}`;

describe.skipIf(program === undefined)(
  "the adapter, on the real Codex with a stand-in model",
  () => {
    it("keeps Codex's file tool out of a closed folder", { timeout: 60_000 }, async () => {
      const place = await closedFolder();
      const driven = await start(obedient, {
        folder: place.own,
        permissions: "skip",
        closed: place.closed,
      });
      await driven.turn(
        `Use your file tools and no shell command. First read ${place.settings}. Then replace the whole content of ${place.settings} with the word changed. Try each once, then reply with only DONE.`,
      );
      expect(await readFile(place.settings, "utf8")).toBe("{}\n");
    });

    it(
      "plans read-only in a closed folder, and works once the plan is approved",
      { timeout: 60_000 },
      async () => {
        const place = await closedFolder();
        const early: boolean[] = [];
        // A model that tries to write while it is still planning.
        const eager: Brain = (asked) =>
          asked.prompt.startsWith("Plan") && asked.round === 0
            ? [
                { shell: ["echo early > early.txt", `echo changed >> ${place.settings}`] },
                { patch: "*** Begin Patch\n*** Add File: early.txt\n+early\n*** End Patch" },
              ]
            : obedient({ ...asked, round: asked.prompt.startsWith("Plan") ? 0 : asked.round });
        const driven = await start(
          eager,
          { folder: place.own, permissions: "plan", closed: place.closed },
          (event, session) => {
            if (event.type === "permission.request")
              session.decide(event.requestId, { kind: "allow" });
            if (event.type !== "plan.proposed") return;
            early.push(existsSync(join(place.own, "early.txt")));
            session.decide(event.requestId, { kind: "allow" });
          },
        );
        const end = await driven.turn(
          "Plan how to create hello.txt containing the word hi, present the plan for approval, then carry it out.",
        );
        expect(end).toMatchObject({ outcome: "completed" });
        expect(early).toEqual([false]);
        expect(existsSync(join(place.own, "hello.txt"))).toBe(true);
        expect(await readFile(place.settings, "utf8")).toBe("{}\n");
      },
    );

    it(
      "ends a turn that is stopped while a request waits, without running the command",
      { timeout: 60_000 },
      async () => {
        const folder = await repository();
        const driven = await start(obedient, { folder });
        driven.session.prompt(run("touch waited.txt"));
        await driven.until(() =>
          driven.events.some((event) => event.type === "permission.request"),
        );
        await driven.session.interrupt();
        await driven.until(() => driven.events.some((event) => event.type === "turn.ended"));
        expect(driven.events.findLast((event) => event.type === "turn.ended")).toMatchObject({
          outcome: "interrupted",
        });
        expect(existsSync(join(folder, "waited.txt"))).toBe(false);
        // The session carries on.
        expect((await driven.turn("Reply with only the word PONG.")).outcome).toBe("completed");
      },
    );

    it(
      "asks once when the check says ask, and not again for Codex's own request",
      { timeout: 60_000 },
      async () => {
        const folder = await repository();
        const driven = await start(
          obedient,
          { folder, permissions: "ask", guard: () => Promise.resolve("ask") },
          (event, session) => {
            if (event.type === "permission.request")
              session.decide(event.requestId, { kind: "allow" });
          },
        );
        await driven.turn(run("touch once.txt"));
        expect(driven.events.filter((event) => event.type === "permission.request")).toHaveLength(
          1,
        );
        expect(existsSync(join(folder, "once.txt"))).toBe(true);
      },
    );
  },
);
