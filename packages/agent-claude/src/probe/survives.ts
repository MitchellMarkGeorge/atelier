import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";

import { z } from "zod";

import { MCP_SERVER, projectFiles } from "./fixtures.ts";
import { portOf, until } from "./harness.ts";
import type { Context, Probe } from "./harness.ts";

function names(list: unknown): string[] {
  const parsed = z
    .array(z.union([z.string(), z.looseObject({ name: z.string() })]))
    .safeParse(list);
  if (!parsed.success) return [];
  return parsed.data.map((entry) => (typeof entry === "string" ? entry : entry.name));
}

function field(message: unknown, name: string): unknown {
  return z.record(z.string(), z.unknown()).safeParse(message).data?.[name];
}

const skills: Probe = {
  id: "survives.skills",
  group: "survives",
  question: "Are the project's skills available?",
  async run(context) {
    const folder = await context.repository("skills", projectFiles("atelier"));
    const live = context.open({ folder });
    const turn = await live.turn("Use the atelier-skill skill and give me the skill codeword.");
    await live.close();
    await context.record("skill", turn.messages);
    const listed = names(
      field(
        turn.messages.find((message) => field(message, "subtype") === "init"),
        "skills",
      ),
    );
    const used = turn.events.some((event) => event.type === "tool.call" && event.tool === "Skill");
    const good = listed.includes("atelier-skill") && turn.text.includes("atelier-skill-ok");
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? `The session's first message listed the skill, and Claude ${used ? "loaded it with the Skill tool" : "answered from it"}.`
        : "The skill was not listed or not used.",
      evidence: {
        listed: listed.filter((name) => name.startsWith("atelier-")),
        usedSkillTool: used,
        reply: turn.text,
      },
    };
  },
};

const hooks: Probe = {
  id: "survives.hooks",
  group: "survives",
  question:
    "Do hooks in the project's own settings run, without a question, as they would in a terminal?",
  async run(context) {
    const folder = await context.repository("hooks", projectFiles("atelier"));
    const live = context.open({ folder });
    const turn = await live.turn("Run exactly this with Bash and nothing else: echo hi");
    await live.close();
    await context.record("project-hook", turn.messages);
    const ran = existsSync(join(folder, "hook-ran.txt"));
    return {
      answer: ran ? "yes" : "no",
      observed: ran
        ? "The hook command in the project's .claude/settings.json ran before the tool call. Nothing asked whether the folder was trusted."
        : "The project's hook did not run.",
      evidence: { hookRan: ran, asked: live.asked.length },
    };
  },
};

const slashCommands: Probe = {
  id: "survives.slash-commands",
  group: "survives",
  question: "Do slash commands work, and can the app list them?",
  async run(context) {
    const folder = await context.repository("commands", projectFiles("atelier"));
    const live = context.open({ folder });
    const listed = (await live.query.supportedCommands()).map((command) => command.name);
    const turn = await live.turn("/atelier-hello");
    await live.close();
    await context.record("slash-command", turn.messages);
    const good = listed.includes("atelier-hello") && turn.text.includes("atelier-command-ok");
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? `The project's command was in the list of ${listed.length} commands the app can ask for, and sending it as a prompt ran it.`
        : "The project's command was not listed or did not run.",
      evidence: {
        listed: listed.includes("atelier-hello"),
        commands: listed.length,
        reply: turn.text,
      },
    };
  },
};

/** A project whose `.mcp.json` lists one local server, and a file that appears if the server is ever started. */
async function mcpProject(
  context: Context,
  name: string,
): Promise<{
  folder: string;
  started: string;
  config: { command: string; args: string[]; env: Record<string, string> };
}> {
  const folder = await context.repository(name);
  const script = join(folder, "atelier-test-server.mjs");
  const started = join(folder, "server-started.txt");
  await writeFile(script, MCP_SERVER);
  const config = { command: process.execPath, args: [script], env: { ATELIER_STARTED: started } };
  await writeFile(
    join(folder, ".mcp.json"),
    `${JSON.stringify({ mcpServers: { "atelier-test-server": config } }, null, 2)}\n`,
  );
  return { folder, started, config };
}

const mcpHeld: Probe = {
  id: "survives.mcp.held",
  group: "survives",
  question: "MCP servers: can a project's own servers be held until the owner allows them?",
  async run(context) {
    // First, what happens when nothing holds them.
    const loose = await mcpProject(context, "mcp-loose");
    const unguarded = context.open({ folder: loose.folder });
    await unguarded.query.initializationResult();
    await until(() => existsSync(loose.started), 8000);
    const looseStatus = (await unguarded.query.mcpServerStatus()).find(
      (server) => server.name === "atelier-test-server",
    );
    await unguarded.close();

    // Held by name through settings, which leaves the person's own servers alone.
    const named = await mcpProject(context, "mcp-named");
    const byName = context.open({
      folder: named.folder,
      options: { settings: { disabledMcpjsonServers: ["atelier-test-server"] } },
    });
    await byName.query.initializationResult();
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const startedWhileNamed = existsSync(named.started);
    const statusWhileNamed = (await byName.query.mcpServerStatus()).find(
      (server) => server.name === "atelier-test-server",
    );
    // Once the owner allows it, the app hands the same server over itself.
    await byName.query.setMcpServers({ "atelier-test-server": { type: "stdio", ...named.config } });
    await until(() => existsSync(named.started), 6000);
    const statusAfterAllow = (await byName.query.mcpServerStatus()).find(
      (server) => server.name === "atelier-test-server",
    );
    await byName.close();

    // Held by ignoring every list but the app's own, and handing the server over once allowed.
    const held = await mcpProject(context, "mcp-held");
    const live = context.open({ folder: held.folder, options: { strictMcpConfig: true } });
    await live.query.initializationResult();
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const startedWhileHeld = existsSync(held.started);
    const statusWhileHeld = (await live.query.mcpServerStatus()).map((server) => server.name);
    const added = await live.query.setMcpServers({
      "atelier-test-server": { type: "stdio", ...held.config },
    });
    await until(() => existsSync(held.started), 8000);
    const turn = await live.turn(
      "Call the echo tool of the atelier-test-server MCP server with the text hello, and reply with only what it returned.",
    );
    await live.close();
    await context.record("mcp-server-allowed-later", turn.messages);

    const strict =
      !startedWhileHeld && existsSync(held.started) && turn.text.includes("echo:hello");
    const settings = !startedWhileNamed && existsSync(named.started);
    return {
      answer: strict || settings ? "yes" : "no",
      observed: `Left alone, the project's server was ${existsSync(loose.started) ? "started as soon as the session opened, with no question" : `not started (status ${looseStatus?.status ?? "not listed"})`}. Named in disabledMcpjsonServers through the settings option, it was ${startedWhileNamed ? "started anyway" : `not run (status ${statusWhileNamed?.status ?? "not listed"})`}, and handing it over afterwards ${existsSync(named.started) ? "started it" : "did not start it"}; the person's own servers are untouched this way. With every list but the app's own ignored (strictMcpConfig), it was ${startedWhileHeld ? "started anyway" : "not run"}; handing it over later ${strict ? "started it in the same session and its tool worked" : "did not work"}. That second way also drops the person's own servers.`,
      evidence: {
        leftAlone: {
          started: existsSync(loose.started),
          status: looseStatus?.status,
          scope: looseStatus?.scope,
        },
        heldByName: {
          startedWhileHeld: startedWhileNamed,
          statusWhileHeld: statusWhileNamed?.status,
          startedAfterAllow: existsSync(named.started),
          statusAfterAllow: statusAfterAllow?.status,
        },
        heldByIgnoringLists: {
          startedWhileHeld,
          listedWhileHeld: statusWhileHeld.includes("atelier-test-server"),
          added,
          toolsAsked: live.asked.map((asked) => asked.tool),
          reply: turn.text,
        },
      },
    };
  },
};

const mcpStatus: Probe = {
  id: "survives.mcp.status",
  group: "survives",
  question:
    "MCP servers: do status and errors reach the app, can a server be turned off, and does a server that needs sign-in say so? Are logos passed on?",
  async run(context) {
    const project = await mcpProject(context, "mcp-status");
    // A server that answers every request with "sign in first".
    const locked = createServer((_request, response) => {
      response.writeHead(401, { "WWW-Authenticate": 'Bearer realm="atelier"' }).end();
    });
    await new Promise<void>((resolve) => locked.listen(0, "127.0.0.1", resolve));
    const port = portOf(locked.address());

    const live = context.open({
      folder: project.folder,
      options: {
        strictMcpConfig: true,
        mcpServers: {
          "atelier-test-server": { type: "stdio", ...project.config },
          "atelier-broken-server": {
            type: "stdio",
            command: join(project.folder, "no-such-program"),
            args: [],
          },
          "atelier-locked-server": { type: "http", url: `http://127.0.0.1:${port}/mcp` },
        },
      },
    });
    await live.query.initializationResult();
    await until(() => existsSync(project.started), 8000);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const before = await live.query.mcpServerStatus();
    await live.query.toggleMcpServer("atelier-test-server", false);
    const after = await live.query.mcpServerStatus();
    await live.close();
    locked.close();

    const status = (list: typeof before, name: string) =>
      list.find((server) => server.name === name);
    const working = status(before, "atelier-test-server");
    const broken = status(before, "atelier-broken-server");
    const needsSignIn = status(before, "atelier-locked-server");
    const off = status(after, "atelier-test-server");
    const logos = JSON.stringify(before).includes("atelier-icon");
    const good =
      working?.status === "connected" && broken?.status === "failed" && off?.status === "disabled";
    return {
      // Partly, because a sign-in could not be started here.
      answer: good ? "partly" : "no",
      observed: good
        ? `A working server reported connected with its tools, a broken one reported failed${broken?.error === undefined ? "" : " with the error text"}, and turning a server off reported disabled. A server that answered 401 reported ${needsSignIn?.status ?? "nothing"}. The server's own icons were ${logos ? "passed on in its status" : "not passed on, so the runner has to fetch logos itself"}. Starting a sign-in was not tested: it needs a real server with OAuth.`
        : "Statuses did not come back as expected.",
      evidence: {
        working: {
          status: working?.status,
          serverInfo: working?.serverInfo,
          tools: working?.tools?.map((tool) => ({
            name: tool.name,
            annotations: tool.annotations,
          })),
        },
        broken: { status: broken?.status, error: broken?.error },
        needsSignIn: { status: needsSignIn?.status, error: needsSignIn?.error },
        turnedOff: off?.status,
        iconsPassedOn: logos,
      },
    };
  },
};

const mcpQuestion: Probe = {
  id: "survives.mcp.question",
  group: "survives",
  question:
    "MCP servers: does a server's question reach the app, and does the answer reach the server?",
  async run(context) {
    const project = await mcpProject(context, "mcp-question");
    const asked: Array<{ server: string; message: string; schema: unknown }> = [];
    const live = context.open({
      folder: project.folder,
      options: {
        strictMcpConfig: true,
        mcpServers: { "atelier-test-server": { type: "stdio", ...project.config } },
        onElicitation: (request) => {
          asked.push({
            server: request.serverName,
            message: request.message,
            schema: request.requestedSchema,
          });
          return Promise.resolve({ action: "accept", content: { colour: "teal" } });
        },
      },
    });
    const turn = await live.turn(
      "Call the ask tool of the atelier-test-server MCP server, and reply with only what it returned.",
    );
    await live.close();
    await context.record("mcp-server-question", turn.messages);
    const good = asked.length > 0 && turn.text.includes("teal");
    return {
      answer: good ? "yes" : "no",
      observed: good
        ? "The server's question arrived with the server's name, its message and the form it wanted filled in. The answer the app gave reached the server."
        : "The server's question did not reach the app, or the answer did not reach the server.",
      evidence: { asked, toolsAsked: live.asked.map((entry) => entry.tool), reply: turn.text },
    };
  },
};

export const survives: Probe[] = [skills, hooks, slashCommands, mcpHeld, mcpStatus, mcpQuestion];
