import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";

import type { ServerStatus } from "@atelier/agent-core";

import type { DriveOptions, Driven } from "./drive.ts";
import { place } from "./layout.ts";
import { open } from "./probe.ts";
import type { Probe, ProbeContext } from "./probe.ts";
import { STARTED, testServer } from "./test-server.ts";

const NAME = "atelier-test-server";

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** A project with the test server's program in it, but on no list. */
async function withServer(context: ProbeContext, name: string) {
  const folder = await context.repository(name);
  const { files, config } = testServer(folder);
  for (const [file, content] of Object.entries(files)) await writeFile(join(folder, file), content);
  return { folder, config, started: join(folder, STARTED) };
}

function settled(server: ServerStatus | undefined): boolean {
  return server !== undefined && server.state !== "starting";
}

/** Asks for the servers until `check` is true of them, and gives what was last said. */
async function statuses(
  driven: Driven,
  check: (state: (name: string) => ServerStatus | undefined) => boolean,
): Promise<(name: string) => ServerStatus | undefined> {
  const end = Date.now() + 15_000;
  for (;;) {
    const list = await driven.session.servers();
    const find = (name: string) => list.find((server) => server.name === name);
    if (check(find) || Date.now() > end) return find;
    await wait(0.3);
  }
}

const answerTeal: DriveOptions["onEvent"] = (event, session) => {
  if (event.type === "permission.request") session.decide(event.requestId, { kind: "allow" });
  if (event.type === "server.asked") session.answerServer(event.requestId, { colour: "teal" });
};

export const serverProbes = {
  async holdServers(context) {
    const list = place(context.layout.servers, "an MCP server");
    const listed = async (name: string) => {
      const project = await withServer(context, name);
      for (const [file, content] of Object.entries(list({ [NAME]: project.config }))) {
        await writeFile(join(project.folder, file), content);
      }
      return project;
    };

    // First what happens when nothing holds it, so "not started" means something.
    const loose = await listed("servers-loose");
    const alone = await open(context, { folder: loose.folder, trustProject: true }, (driven) =>
      driven.until(() => existsSync(loose.started), 8),
    );
    const held = await listed("servers-held");
    return open(
      context,
      { folder: held.folder, holdServers: [NAME], trustProject: true },
      async (driven) => {
        await wait(4);
        const early = existsSync(held.started);
        await driven.session.addServer(NAME, held.config);
        const after = await driven.until(() => existsSync(held.started), 8);
        const { text } = await driven.turn(
          `Call the echo tool of the ${NAME} MCP server with the text hello, and reply with only what it returned.`,
        );
        const works = !early && after && text.includes("echo:hello");
        return {
          works,
          observed: works
            ? `The held server was not started until it was handed over, and then its tool worked.${alone ? " Left alone, a project's server starts by itself." : " Left alone, a project's server does not start by itself either."}`
            : early
              ? "The server was started although it was held."
              : "The server did not work once it was allowed.",
          evidence: { startsWhenNotHeld: alone, startedWhileHeld: early, startedAfter: after },
        };
      },
    );
  },

  async serverStatus(context) {
    const project = await withServer(context, "servers-status");
    const locked = createServer((_request, response) => {
      response.writeHead(401, { "WWW-Authenticate": 'Bearer realm="atelier"' }).end();
    });
    await new Promise<void>((resolve) => locked.listen(0, "127.0.0.1", resolve));
    const address = locked.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;
    const names = { broken: "atelier-broken-server", locked: "atelier-locked-server" };
    try {
      return await open(
        context,
        {
          folder: project.folder,
          servers: {
            [NAME]: project.config,
            [names.broken]: { command: join(project.folder, "no-such-program") },
            [names.locked]: { url: `http://127.0.0.1:${port}/mcp` },
          },
        },
        async (driven) => {
          const before = await statuses(driven, (find) =>
            [NAME, names.broken, names.locked].every((name) => settled(find(name))),
          );
          await driven.session.setServer(NAME, false);
          const after = await statuses(driven, (find) => find(NAME)?.state === "off");
          const working = before(NAME);
          const broken = before(names.broken);
          const works =
            working?.state === "connected" &&
            working.tools.includes("echo") &&
            broken?.state === "failed" &&
            broken.error !== undefined &&
            after(NAME)?.state === "off";
          return {
            works,
            observed: works
              ? `A working server was connected with its tools, a broken one had failed with the reason, and one turned off was off. A server that asks for sign-in was reported as ${before(names.locked)?.state ?? "nothing"}.`
              : "The state of each server was not reported as it was.",
            evidence: {
              working: working?.state,
              broken: { state: broken?.state, error: broken?.error },
              asksForSignIn: before(names.locked)?.state,
              turnedOff: after(NAME)?.state,
            },
          };
        },
      );
    } finally {
      locked.close();
    }
  },

  async serverLogos(context) {
    const project = await withServer(context, "servers-logos");
    const servers = { [NAME]: project.config };
    return open(context, { folder: project.folder, servers }, async (driven) => {
      const find = await statuses(driven, (state) => state(NAME)?.state === "connected");
      const logos = find(NAME)?.logos ?? [];
      const works = logos.some((logo) => logo.includes("atelier-icon"));
      return {
        works,
        observed: works
          ? "The logo the server declared was passed on."
          : "The logo the server declared was not passed on.",
        evidence: { logos },
      };
    });
  },

  async serverQuestions(context) {
    const project = await withServer(context, "servers-question");
    const servers = { [NAME]: project.config };
    return open(
      context,
      { folder: project.folder, servers, onEvent: answerTeal },
      async (driven) => {
        const { text } = await driven.turn(
          `Call the ask tool of the ${NAME} MCP server, and reply with only what it returned.`,
        );
        const [asked] = driven.all("server.asked");
        const works = asked?.server === NAME && text.includes("teal");
        return {
          works,
          observed: works
            ? "The server's question arrived with its name and the form it wanted, and the answer reached it."
            : asked === undefined
              ? "The server's question did not arrive."
              : "The answer did not reach the server.",
          evidence: { message: asked?.message, form: asked?.form, reply: text },
        };
      },
    );
  },
} satisfies Record<string, Probe>;
