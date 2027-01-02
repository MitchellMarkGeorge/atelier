import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readRecording } from "@atelier/agent-claude";
import { recordedTurns, replayProgram, replaySeen } from "@atelier/agent-claude/replay";
import { newId } from "@atelier/protocol";
import type { SessionId } from "@atelier/protocol";
import type { LoopbackRouter } from "@atelier/runner-server";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { launchRunner } from "./launch.ts";
import type { LaunchedRunner } from "./launch.ts";

const recording = (name: string) =>
  readRecording(
    new URL(`../../../packages/agent-claude/recordings/ability-${name}.jsonl`, import.meta.url)
      .pathname,
  );

/** Each test starts real programs, so it takes longer than most. */
const SLOW = { timeout: 60_000 };

let base: string;
let project: string;
let atelier: string;
let claude: string;
let log: string;
let runner: LaunchedRunner | undefined;

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), "atelier-program-")));
  project = join(base, "notes");
  atelier = join(base, "atelier");
  claude = join(base, "claude");
  log = "";
  await mkdir(project);
  await mkdir(claude);
});

afterEach(async () => {
  await runner?.stop();
  runner = undefined;
  await rm(base, { recursive: true });
});

async function launch(): Promise<LaunchedRunner> {
  runner = await launchRunner({
    folder: atelier,
    origins: ["atelier://app"],
    claude: join(claude, "claude"),
    log: (text) => (log += text),
  });
  return runner;
}

function client() {
  if (runner === undefined) throw new Error("There is no runner.");
  return createTRPCClient<LoopbackRouter>({
    links: [
      httpBatchLink({
        url: `http://127.0.0.1:${runner.port}/trpc`,
        headers: { authorization: `Bearer ${runner.secret}` },
      }),
    ],
  });
}

async function create(prompt: string): Promise<SessionId> {
  const { session } = await client().session.create.mutate({
    requestId: newId("request"),
    folder: project,
    agent: "claude",
    prompt,
  });
  return session.id;
}

async function types(sessionId: SessionId): Promise<string[]> {
  const { events } = await client().session.events.query({ sessionId });
  return events.map((event) => event.type);
}

function waitFor<Result>(check: () => Promise<Result>): Promise<Result> {
  return vi.waitFor(check, { interval: 20, timeout: 15_000 });
}

async function kill(): Promise<void> {
  if (runner === undefined) throw new Error("There is no runner.");
  const exited = once(runner.process, "exit");
  runner.process.kill("SIGKILL");
  await exited;
  runner = undefined;
}

describe("the runner as a program", SLOW, () => {
  it("runs a session in a plain folder, and carries on after it is killed in a turn", async () => {
    const turns = recordedTurns((await recording("permissionRequests")).messages);
    const [first = [], second = []] = turns;
    await replayProgram(claude, [
      // Killed after the command was asked for, and before it came back.
      { messages: first, holdAfter: 18 },
      { messages: second },
      { messages: first },
    ]);
    await launch();
    const sessionId = await create("Make the file.");
    await client().prompt.send.mutate({
      requestId: newId("request"),
      sessionId,
      text: "Then the next one.",
    });
    await waitFor(async () => {
      expect((await types(sessionId)).at(-1)).toBe("tool.call");
    });
    const before = await types(sessionId);

    await kill();
    await launch();
    await waitFor(async () => {
      const { sessions } = await client().session.list.query({});
      expect(sessions[0]?.activity).toBe("idle");
    });
    const after = await types(sessionId);
    const seen = await replaySeen(claude);

    expect(after.slice(0, before.length)).toEqual(before);
    expect(after[before.length]).toBe("turn.resumed");
    expect(after.filter((type) => type === "turn.started")).toHaveLength(2);
    expect(after.filter((type) => type === "turn.ended")).toHaveLength(2);
    expect(seen.flatMap((entry) => ("prompt" in entry ? [entry.prompt] : []))).toEqual([
      "Make the file.",
      expect.stringMatching(/cut off/),
      "Then the next one.",
    ]);
    const starts = seen.flatMap((entry) => ("started" in entry ? [entry.started.join(" ")] : []));
    expect(starts).toHaveLength(2);
    expect(starts[0]).not.toContain("--resume");
    expect(starts[1]).toContain("--resume");
  });

  it("waits for a person once it was killed three times in one turn", async () => {
    const [first = []] = recordedTurns((await recording("resume")).messages);
    const held = { messages: first, holdAfter: 1 };
    await replayProgram(claude, [held, held, held, held]);
    await launch();
    const sessionId = await create("Go.");
    for (let count = 1; count <= 3; count += 1) {
      await waitFor(async () => {
        const starts = (await types(sessionId)).filter((type) => type === "agent.started");
        expect(starts).toHaveLength(count);
      });
      await kill();
      await launch();
    }
    await waitFor(async () => {
      expect((await types(sessionId)).at(-1)).toBe("turn.paused");
    });

    expect((await replaySeen(claude)).filter((entry) => "prompt" in entry)).toHaveLength(3);
  });

  it("lets one runner in at a time, and says why", async () => {
    await replayProgram(claude, []);
    await launch();

    await expect(
      launchRunner({ folder: atelier, origins: [], claude: join(claude, "claude") }),
    ).rejects.toMatchObject({ code: "already-running" });
  });

  it("stops when the program that started it goes away", async () => {
    const [first = []] = recordedTurns((await recording("resume")).messages);
    await replayProgram(claude, [{ messages: first, holdAfter: 1 }]);
    const launching = new URL("launch.ts", import.meta.url).href;
    const parent = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const { launchRunner } = await import(${JSON.stringify(launching)});
         const runner = await launchRunner(${JSON.stringify({
           folder: atelier,
           origins: [],
           claude: join(claude, "claude"),
         })});
         process.stdout.write(String(runner.process.pid));`,
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    const pid = Number(String((await once(parent.stdout, "data"))[0]));
    parent.kill("SIGKILL");

    await waitFor(async () => {
      expect(() => process.kill(pid, 0)).toThrow(/ESRCH/);
      await Promise.resolve();
    });
  });

  it("leaves nothing an agent's command could use to get in", async () => {
    // The stand-in looks around as any program of this user can, with no sandbox to stop it.
    const found = join(base, "found.txt");
    await writeFile(
      join(claude, "claude"),
      `#!/bin/sh
[ "$1" = --version ] && echo "2.1.358 (Claude Code)" && exit
{
  env
  ps -axww -o args=
  cat /proc/$PPID/environ /proc/$PPID/cmdline 2>/dev/null | tr '\\0' '\\n'
  ls -l /dev/fd/
  (cat <&3) 2>&1
  echo looked
} > '${found}' 2>&1
exec cat > /dev/null
`,
      { mode: 0o755 },
    );
    const { secret, port } = await launch();
    await create("Look around.");
    const text = await waitFor(async () => {
      const seen = await readFile(found, "utf8");
      expect(seen).toContain("looked");
      return seen;
    });
    const files = await readdir(atelier, { recursive: true, withFileTypes: true });
    const contents = await Promise.all(
      files
        .filter((entry) => entry.isFile())
        .map((entry) => readFile(join(entry.parentPath, entry.name), "latin1")),
    );

    expect(contents.length).toBeGreaterThan(1);
    for (const place of [text, log, ...contents]) expect(place).not.toContain(secret);
    expect(text).toContain("--folder=");
    const reply = await fetch(`http://127.0.0.1:${port}/trpc/session.list?input=%7B%7D`);
    expect(reply.status).toBe(401);
  });
});
