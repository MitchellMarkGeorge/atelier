import { describe, expect, it } from "vitest";

import { Envelope, PROTOCOL_VERSION, envelope } from "./envelope.ts";

describe("Envelope", () => {
  it("accepts a message made by envelope()", () => {
    const message = envelope("msg_1", "session.create", { folder: "/tmp/project" });

    expect(Envelope.parse(message)).toEqual({
      v: PROTOCOL_VERSION,
      id: "msg_1",
      type: "session.create",
      body: { folder: "/tmp/project" },
    });
  });

  it("rejects a message without a type", () => {
    const result = Envelope.safeParse({ v: 1, id: "msg_1", body: {} });

    expect(result.success).toBe(false);
  });

  it("rejects a version that is not a positive whole number", () => {
    const result = Envelope.safeParse({ v: 0, id: "msg_1", type: "session.create", body: {} });

    expect(result.success).toBe(false);
  });
});
