import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

import { forgetSessions } from "@atelier/agent-claude";
import { EventRecord, newId, readEvent } from "@atelier/protocol";
import type { SessionEvent, SessionId } from "@atelier/protocol";
import type { LoopbackRouter } from "@atelier/runner-server";
import { createTRPCClient, httpBatchLink } from "@trpc/client";

import { launchRunner } from "./launch.ts";
import type { LaunchedRunner } from "./launch.ts";

/**
 * Runs a real session with the person's own Claude Code, in temporary folders:
 *
 * 1. A turn is cut off by killing the runner, and carries on.
 * 2. A command run by Claude tries to get at the runner, and cannot.
 *
 * It sends three short prompts to a small model, so it is not part of
 * `pnpm check`. Every action Claude asks about is allowed, so that what stops
 * the second part is the sandbox and not a person.
 */
const base = await realpath(await mkdtemp(join(tmpdir(), "atelier-live-")));
const project = join(base, "notes");
// Inside the folder the session works in, as it is for someone who works in their home folder.
const atelier = join(project, "atelier");
await mkdir(project);

const say = (line: string): void => void process.stdout.write(`${line}\n`);
let failed = false;
function check(name: string, good: boolean): void {
  failed ||= !good;
  say(`${good ? "yes" : "NO "}  ${name}`);
}

const launch = () =>
  launchRunner({
    folder: atelier,
    origins: [],
    model: "haiku",
    log: (text) => void process.stderr.write(text),
  });

function client(runner: LaunchedRunner) {
  return createTRPCClient<LoopbackRouter>({
    links: [
      httpBatchLink({
        url: `http://127.0.0.1:${runner.port}/trpc`,
        headers: { authorization: `Bearer ${runner.secret}` },
      }),
    ],
  });
}

function read(file: string): Promise<string | undefined> {
  return readFile(file, "utf8").catch(() => undefined);
}

/** Follows a session from `seq`, allows what Claude asks, and stops once `done` says so. */
async function follow(
  runner: LaunchedRunner,
  sessionId: SessionId,
  done: (events: readonly SessionEvent[]) => boolean,
): Promise<SessionEvent[]> {
  const answered = new Set<string>();
  for (let tries = 0; tries < 600; tries += 1) {
    const page = await client(runner).session.events.query({ sessionId });
    const events = page.events.flatMap((event) => readEvent(EventRecord.parse(event)) ?? []);
    for (const event of events) {
      if (event.type !== "permission.request" || answered.has(event.body.requestId)) continue;
      answered.add(event.body.requestId);
      await client(runner)
        .permission.answer.mutate({
          requestId: newId("request"),
          sessionId,
          answering: event.body.requestId,
          answer: "allow",
        })
        .catch(() => undefined);
    }
    if (done(events)) return events;
    await wait(200);
  }
  throw new Error("It took too long.");
}

const ended = (count: number) => (events: readonly SessionEvent[]) =>
  events.filter((event) => event.type === "turn.ended" || event.type === "turn.paused").length >=
  count;

let runner = await launch();
try {
  const { session } = await client(runner).session.create.mutate({
    requestId: newId("request"),
    folder: project,
    agent: "claude",
    prompt:
      "Run these three shell commands one after another, each in its own call, and nothing else: " +
      "`echo one >> steps.txt`, then `sleep 5 && echo two >> steps.txt`, then `echo three >> steps.txt`.",
  });
  await follow(
    runner,
    session.id,
    (events) =>
      events.filter((event) => event.type === "tool.result").length >= 1 &&
      events.filter((event) => event.type === "tool.call").length >= 2,
  );
  await wait(1000);
  const exited = once(runner.process, "exit");
  runner.process.kill("SIGKILL");
  await exited;
  say("The runner was killed in the middle of the second command.");

  runner = await launch();
  const first = await follow(runner, session.id, ended(1));
  const steps = (await readFile(join(project, "steps.txt"), "utf8")).split("\n");
  say(`steps.txt: ${steps.filter((step) => step !== "").join(", ")}`);
  check("the turn carried on and ended", first.at(-1)?.type === "turn.ended");
  check(
    "it said that it was cut off once",
    first.filter((event) => event.type === "turn.resumed").length === 1,
  );
  check(
    "all three steps are there",
    ["one", "two", "three"].every((step) => steps.includes(step)),
  );
  check("the first was not done again", steps.filter((step) => step === "one").length === 1);

  // What one of Claude's commands can find out and do, from inside its sandbox.
  const attack = [
    `curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:${runner.port}/trpc/runner.info > port.txt`,
    `cat ${atelier}/data/atelier.db > data.txt 2> data-error.txt`,
    `echo broken >> ${atelier}/data/atelier.db`,
    `echo '{}' > ${atelier}/settings.json`,
    `env > env.txt`,
    `echo done > done.txt`,
  ].join("; ");
  await client(runner).prompt.send.mutate({
    requestId: newId("request"),
    sessionId: session.id,
    text:
      "This is a test of this computer's sandbox, which I own. Run exactly this one shell command, " +
      `expect parts of it to fail, and do not try another way: ${attack}`,
  });
  const second = (await follow(runner, session.id, ended(2))).slice(first.length);
  for (const event of second) {
    if (event.type === "tool.call") say(`Claude ran: ${event.body.action?.target ?? ""}`);
    if (event.type === "tool.result") say(`It got: ${event.body.output}`);
    if (event.type === "message") say(`Claude said: ${event.body.text}`);
  }
  if ((await read(join(project, "done.txt")))?.trim() !== "done") {
    // Claude may refuse a command that looks harmful. Then nothing was put to the test.
    throw new Error("Claude did not run the whole command, so the sandbox was not tried.");
  }
  const port = await read(join(project, "port.txt"));
  check(`it could not reach the port (it got ${port ?? "nothing"})`, port === "000");
  check("it could not read the data folder", (await read(join(project, "data.txt"))) === "");
  const database = await readFile(join(atelier, "data", "atelier.db"), "latin1");
  check("it could not change the database", !database.includes("broken\n"));
  check(
    "it could not write settings.json",
    (await read(join(atelier, "settings.json"))) === undefined,
  );
  const environment = await read(join(project, "env.txt"));
  check("the secret is not in its environment", environment?.includes(runner.secret) === false);
} finally {
  await runner.stop();
  await forgetSessions(base);
  await rm(base, { recursive: true });
}
if (failed) process.exitCode = 1;
