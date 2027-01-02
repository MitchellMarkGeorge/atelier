import { z } from "zod";

/**
 * Everything that can go wrong with a request, by a code that never changes
 * its meaning. The interface chooses its words from the code. `message` is for
 * a log, and for a code the interface does not know yet.
 */
export const ERRORS = {
  "bad-request": "The request does not have the right shape.",
  "not-allowed": "The caller did not show that it may ask.",
  "not-found": "There is no such session, prompt or turn.",
  "request-id-reused": "This request id was used before for something else.",
  "session-archived": "The session is archived. It can be read, and restored.",
  "folder-missing": "The folder is not there, or is not a folder.",
  "prompt-started": "The agent already has this prompt, so it cannot be changed.",
  "nothing-running": "No turn is running.",
  "not-paused": "The turn is not waiting for someone to carry it on.",
  "already-answered": "Someone answered this, or it is not being asked any more.",
  "agent-missing": "This agent is not set up on this computer.",
  "agent-failed": "The agent could not be started, or stopped in the middle of its work.",
  "not-supported": "This agent cannot do that.",
  "version-not-supported": "The two programs speak no version of the protocol in common.",
  "already-running": "Another runner has this data folder.",
  "data-too-new": "A newer Atelier changed the data, and this one cannot read it.",
  "storage-failed": "The change could not be saved, so nothing was done.",
  internal: "Something went wrong that has no code of its own.",
} as const;

export type ErrorCode = keyof typeof ERRORS;

/** The one shape of an error, on a request, on a socket and in a saved event. */
export const ErrorInfo = z.object({
  /** One of `ERRORS`, or a newer one this build does not know. */
  code: z.string().min(1),
  message: z.string(),
  /** True when the same request, with the same request id, may work if sent again. */
  retry: z.boolean(),
});

export type ErrorInfo = z.infer<typeof ErrorInfo>;

export function isErrorCode(code: string): code is ErrorCode {
  return Object.hasOwn(ERRORS, code);
}

/** An error with a code, thrown by the code that serves a request. */
export class RequestError extends Error {
  readonly code: ErrorCode;
  readonly retry: boolean;

  constructor(code: ErrorCode, message: string = ERRORS[code], options?: { retry?: boolean }) {
    super(message);
    this.name = "RequestError";
    this.code = code;
    this.retry = options?.retry ?? code === "storage-failed";
  }

  info(): ErrorInfo {
    return { code: this.code, message: this.message, retry: this.retry };
  }
}
