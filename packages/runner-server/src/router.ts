import { LOOPBACK, RequestError } from "@atelier/protocol";
import type { ErrorCode, ErrorInfo } from "@atelier/protocol";
import type { Requests } from "@atelier/runner";
import { TRPCError, initTRPC } from "@trpc/server";
import { ZodError } from "zod";

/** The nearest of tRPC's own codes, which decide the HTTP status. The client reads ours. */
const STATUS: Readonly<Record<ErrorCode, TRPCError["code"]>> = {
  "bad-request": "BAD_REQUEST",
  "not-allowed": "UNAUTHORIZED",
  "not-found": "NOT_FOUND",
  "request-id-reused": "CONFLICT",
  "session-archived": "CONFLICT",
  "folder-missing": "PRECONDITION_FAILED",
  "prompt-started": "CONFLICT",
  "nothing-running": "CONFLICT",
  "not-paused": "CONFLICT",
  "already-answered": "CONFLICT",
  "agent-missing": "PRECONDITION_FAILED",
  "agent-failed": "PRECONDITION_FAILED",
  "not-supported": "PRECONDITION_FAILED",
  "version-not-supported": "PRECONDITION_FAILED",
  "already-running": "CONFLICT",
  "data-too-new": "PRECONDITION_FAILED",
  "storage-failed": "INTERNAL_SERVER_ERROR",
  internal: "INTERNAL_SERVER_ERROR",
};

/** What the client is told about an error. An unexpected one says nothing of itself: it may hold anything. */
export function errorInfo(error: TRPCError): ErrorInfo {
  if (error.cause instanceof RequestError) return error.cause.info();
  if (error.cause instanceof ZodError) {
    const where = error.cause.issues.map((issue) => issue.path.join(".")).join(", ");
    return new RequestError("bad-request", `This is not right: ${where || "the input"}.`).info();
  }
  if (error.code === "NOT_FOUND") {
    return new RequestError("bad-request", "There is no such request.").info();
  }
  if (error.code === "INTERNAL_SERVER_ERROR") return new RequestError("internal").info();
  return new RequestError("bad-request").info();
}

const t = initTRPC.create({
  // Never a stack trace, whatever the environment says.
  isDev: false,
  errorFormatter: ({ shape, error }) => {
    const info = errorInfo(error);
    return { ...shape, message: info.message, data: { ...shape.data, error: info } };
  },
});

const ask = t.procedure.use(async ({ next }) => {
  const result = await next();
  if (!result.ok && result.error.cause instanceof RequestError) {
    const { cause } = result.error;
    throw new TRPCError({ code: STATUS[cause.code], message: cause.message, cause });
  }
  return result;
});

/**
 * The loopback contract as tRPC. A client writes `session.create.mutate(…)`.
 * Changes are mutations and reads are queries, but for the ticket: each one is
 * new, so it must never come from a cache.
 */
export function loopbackRouter(
  requests: Requests,
  newTicket: () => { ticket: string; expiresAt: number },
) {
  return t.router({
    runner: t.router({
      info: ask
        .input(LOOPBACK["runner.info"].input)
        .query(({ input }) => requests["runner.info"](input)),
    }),
    socket: t.router({
      ticket: ask.input(LOOPBACK["socket.ticket"].input).mutation(newTicket),
    }),
    session: t.router({
      create: ask
        .input(LOOPBACK["session.create"].input)
        .mutation(({ input }) => requests["session.create"](input)),
      list: ask
        .input(LOOPBACK["session.list"].input)
        .query(({ input }) => requests["session.list"](input)),
      get: ask
        .input(LOOPBACK["session.get"].input)
        .query(({ input }) => requests["session.get"](input)),
      events: ask
        .input(LOOPBACK["session.events"].input)
        .query(({ input }) => requests["session.events"](input)),
      rename: ask
        .input(LOOPBACK["session.rename"].input)
        .mutation(({ input }) => requests["session.rename"](input)),
      setPermissions: ask
        .input(LOOPBACK["session.set-permissions"].input)
        .mutation(({ input }) => requests["session.set-permissions"](input)),
      archive: ask
        .input(LOOPBACK["session.archive"].input)
        .mutation(({ input }) => requests["session.archive"](input)),
      restore: ask
        .input(LOOPBACK["session.restore"].input)
        .mutation(({ input }) => requests["session.restore"](input)),
    }),
    prompt: t.router({
      send: ask
        .input(LOOPBACK["prompt.send"].input)
        .mutation(({ input }) => requests["prompt.send"](input)),
      change: ask
        .input(LOOPBACK["prompt.change"].input)
        .mutation(({ input }) => requests["prompt.change"](input)),
      remove: ask
        .input(LOOPBACK["prompt.remove"].input)
        .mutation(({ input }) => requests["prompt.remove"](input)),
    }),
    turn: t.router({
      stop: ask
        .input(LOOPBACK["turn.stop"].input)
        .mutation(({ input }) => requests["turn.stop"](input)),
      resume: ask
        .input(LOOPBACK["turn.resume"].input)
        .mutation(({ input }) => requests["turn.resume"](input)),
    }),
    subagent: t.router({
      stop: ask
        .input(LOOPBACK["subagent.stop"].input)
        .mutation(({ input }) => requests["subagent.stop"](input)),
    }),
    permission: t.router({
      answer: ask
        .input(LOOPBACK["permission.answer"].input)
        .mutation(({ input }) => requests["permission.answer"](input)),
    }),
    plan: t.router({
      answer: ask
        .input(LOOPBACK["plan.answer"].input)
        .mutation(({ input }) => requests["plan.answer"](input)),
    }),
    question: t.router({
      answer: ask
        .input(LOOPBACK["question.answer"].input)
        .mutation(({ input }) => requests["question.answer"](input)),
    }),
    server: t.router({
      answer: ask
        .input(LOOPBACK["server.answer"].input)
        .mutation(({ input }) => requests["server.answer"](input)),
    }),
  });
}

/** For a client, which imports the type and none of the code. */
export type LoopbackRouter = ReturnType<typeof loopbackRouter>;
