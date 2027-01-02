import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

import type { SessionId } from "@atelier/protocol";
import type { Runner } from "@atelier/runner";
import { fastifyTRPCPlugin } from "@trpc/server/adapters/fastify";
import type { FastifyTRPCPluginOptions } from "@trpc/server/adapters/fastify";
import fastify from "fastify";
import { WebSocketServer } from "ws";
import type { WebSocket } from "ws";

import { CLOSE, Connection } from "./connection.ts";
import { Gate } from "./gate.ts";
import type { Refusal } from "./gate.ts";
import { loopbackRouter } from "./router.ts";
import type { LoopbackRouter } from "./router.ts";

/** A long prompt of four-byte characters, and room around it. */
const MAX_REQUEST_BYTES = 8 * 1024 * 1024;
/** What a client sends on a socket is small. */
const MAX_MESSAGE_BYTES = 64 * 1024;
const HEARTBEAT_MS = 30_000;

export interface ServeOptions {
  readonly runner: Runner;
  /** The pages that may ask: the app's own window, such as `atelier://app`. Nothing else in a browser may. */
  readonly origins: readonly string[];
  readonly now?: () => number;
  /** Receives what went wrong. Never a secret, a ticket or anything someone wrote. */
  readonly log?: (line: string) => void;
  /** Told of everyone who was turned away, and why. */
  readonly onRefused?: (why: Refusal) => void;
}

export interface LoopbackServer {
  readonly port: number;
  readonly secret: string;
  close(): Promise<void>;
}

/** Opens a runner to the app on this computer, and to nobody else. */
export async function serveRunner(options: ServeOptions): Promise<LoopbackServer> {
  const { runner } = options;
  const log = options.log ?? (() => undefined);
  const gate = new Gate(options.origins, options.now ?? Date.now);

  const refused = (why: Refusal): void => {
    log(`Turned away a request: wrong ${why}.`);
    options.onRefused?.(why);
  };

  const app = fastify({
    logger: false,
    bodyLimit: MAX_REQUEST_BYTES,
    // A batch of requests has all their names in its address.
    routerOptions: { maxParamLength: 5000 },
    forceCloseConnections: true,
  });

  // Runs before a body is read, for every address, also one that does not exist.
  app.addHook("onRequest", async (request, reply) => {
    const { headers } = request;
    const address = gate.checkAddress(headers);
    if (address !== undefined) {
      refused(address);
      return reply.code(403).header("connection", "close").send();
    }
    if (headers.origin !== undefined) {
      // The app's window is a page of its own, so the browser asks whether it may read the answer.
      reply.header("access-control-allow-origin", headers.origin).header("vary", "origin");
      if (request.method === "OPTIONS") {
        return reply
          .code(204)
          .header("access-control-allow-methods", "GET, POST")
          .header("access-control-allow-headers", "authorization, content-type")
          .header("access-control-max-age", "600")
          .send();
      }
    }
    const secret = gate.checkSecret(headers);
    if (secret !== undefined) {
      refused(secret);
      return reply.code(401).header("connection", "close").send();
    }
    reply.header("cache-control", "no-store");
    return undefined;
  });

  await app.register(fastifyTRPCPlugin, {
    prefix: "/trpc",
    trpcOptions: {
      router: loopbackRouter(runner.requests, () => gate.newTicket()),
      onError: ({ error, path }) => {
        if (error.code === "INTERNAL_SERVER_ERROR") log(`${path ?? "A request"}: ${error.message}`);
      },
    },
  } satisfies FastifyTRPCPluginOptions<LoopbackRouter>);

  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
    perMessageDeflate: false,
  });
  const connections = new Map<WebSocket, { connection: Connection; alive: boolean }>();

  app.server.on("upgrade", (request: IncomingMessage, stream: Duplex, head: Buffer) => {
    const [path, query] = (request.url ?? "").split("?", 2);
    const ticket = new URLSearchParams(query).get("ticket");
    const why = gate.checkAddress(request.headers) ?? gate.takeTicket(ticket);
    if (why !== undefined || path !== "/socket") {
      if (why !== undefined) refused(why);
      const status = why === undefined ? "404 Not Found" : "403 Forbidden";
      stream.on("error", () => undefined);
      stream.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(request, stream, head, (socket) => {
      const entry = { connection: new Connection(socket, runner.requests, log), alive: true };
      connections.set(socket, entry);
      socket.on("pong", () => {
        entry.alive = true;
      });
      socket.on("error", () => {
        socket.terminate();
      });
      socket.on("close", () => connections.delete(socket));
    });
  });

  const heartbeat = setInterval(() => {
    for (const [socket, entry] of connections) {
      if (!entry.alive) socket.terminate();
      entry.alive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);

  /** Each session's row as it was last sent, without what changes with every event. */
  const rows = new Map<SessionId, string>();
  const unwatch = runner.watch((notice) => {
    let changed = false;
    if (notice.kind === "saved") {
      const { lastSeq: _, updatedAt: __, ...row } = notice.session;
      const text = JSON.stringify(row);
      changed = rows.get(notice.session.id) !== text;
      rows.set(notice.session.id, text);
    }
    for (const { connection } of connections.values()) connection.notice(notice, changed);
  });

  // Only this computer, and a port that nobody can know beforehand.
  await app.listen({ host: "127.0.0.1", port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === "string") throw new Error("The server has no port.");
  gate.port = address.port;

  return {
    port: address.port,
    secret: gate.secret,
    close: async () => {
      clearInterval(heartbeat);
      unwatch();
      for (const socket of connections.keys()) socket.close(CLOSE.stopping, "Stopping");
      const late = setTimeout(() => {
        for (const socket of connections.keys()) socket.terminate();
      }, 1000);
      await app.close();
      clearTimeout(late);
      sockets.close();
    },
  };
}
