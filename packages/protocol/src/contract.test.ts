import { describe, expect, it } from "vitest";

import { ERRORS, ErrorInfo, RequestError } from "./error.ts";
import { STORY, exampleId } from "./fixtures/index.ts";
import { LOOPBACK } from "./loopback.ts";
import { agreeVersion, readClientMessage, readRunnerMessage } from "./socket.ts";

const requestId = exampleId("request", 1);
const sessionId = exampleId("session", 1);

describe("the loopback contract", () => {
  it("asks for a request id on every change and on nothing else", () => {
    for (const [name, operation] of Object.entries(LOOPBACK)) {
      expect("requestId" in operation.input.shape, name).toBe(operation.kind === "change");
      if (operation.kind === "change") expect(operation.errors).toContain("request-id-reused");
      for (const code of operation.errors) expect(ERRORS).toHaveProperty(code);
    }
  });

  it("fills in what can be left out", () => {
    const { input } = LOOPBACK["session.create"];

    expect(input.parse({ requestId, folder: "/tmp/notes", agent: "claude" })).toEqual({
      requestId,
      folder: "/tmp/notes",
      agent: "claude",
      permissions: "ask",
    });
  });

  it("refuses a prompt with nothing in it", () => {
    const { input } = LOOPBACK["prompt.send"];

    expect(input.safeParse({ requestId, sessionId, text: " \n" }).success).toBe(false);
    expect(input.safeParse({ requestId, sessionId, text: " hello " }).data?.text).toBe(" hello ");
  });
});

describe("RequestError", () => {
  it("becomes the shape a client reads", () => {
    const info = new RequestError("storage-failed").info();

    expect(ErrorInfo.parse(info)).toEqual(info);
    expect(info).toEqual({
      code: "storage-failed",
      message: ERRORS["storage-failed"],
      retry: true,
    });
  });
});

describe("socket messages", () => {
  it("are read by their type", () => {
    const body = { sessionId, events: STORY.slice(0, 2) };

    expect(readRunnerMessage({ type: "session.events", body })).toEqual({
      type: "session.events",
      body,
    });
    expect(readClientMessage({ type: "session.follow", body: { sessionId } })).toEqual({
      type: "session.follow",
      body: { sessionId },
    });
  });

  it("give nothing for a type that is not known, and throw for a bad body", () => {
    expect(readClientMessage({ type: "session.paint", body: {} })).toBeUndefined();
    expect(readClientMessage({ type: "toString", body: {} })).toBeUndefined();
    expect(() => readClientMessage({ type: "session.follow", body: {} })).toThrow();
  });
});

describe("agreeVersion", () => {
  it("picks the newest version both speak", () => {
    expect(agreeVersion({ oldest: 1, newest: 3 }, { oldest: 2, newest: 5 })).toBe(3);
    expect(agreeVersion({ oldest: 1, newest: 1 }, { oldest: 1, newest: 1 })).toBe(1);
    expect(agreeVersion({ oldest: 1, newest: 1 }, { oldest: 2, newest: 5 })).toBeUndefined();
    expect(agreeVersion({ oldest: 6, newest: 7 }, { oldest: 2, newest: 5 })).toBeUndefined();
  });
});
