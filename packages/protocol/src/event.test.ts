import { describe, expect, it } from "vitest";

import { AgentEvent } from "./agent-event.ts";
import { EVENT_TYPES, EventRecord, bodySize, readEvent } from "./event.ts";
import { currentShape } from "./history.ts";
import { EXAMPLES, STORY } from "./fixtures/index.ts";

describe("readEvent", () => {
  it.each(EVENT_TYPES)("reads every example of %s", (type) => {
    const examples = EXAMPLES.get(type) ?? [];
    expect(examples.length).toBeGreaterThan(0);
    for (const event of examples) {
      const record = EventRecord.parse(JSON.parse(JSON.stringify(event)));
      expect(readEvent(record)).toEqual(event);
    }
  });

  it("gives nothing for a type it does not know, which a newer build wrote", () => {
    const record = EventRecord.parse({ ...STORY[0], type: "session.painted", body: { hue: 1 } });

    expect(readEvent(record)).toBeUndefined();
  });

  it("throws for a type it knows with a body that is wrong", () => {
    const record = EventRecord.parse({ ...STORY[0], body: {} });

    expect(() => readEvent(record)).toThrow();
  });
});

describe("the events an agent reports", () => {
  // These are kept or shown in another way.
  const ELSEWHERE = {
    "session.started": "agent.started",
    "tool.output": undefined,
    "subagent.progress": undefined,
    "rate-limit": undefined,
  };

  it("each have a saved event of the same name", () => {
    for (const option of AgentEvent.options) {
      const type = option.shape.type.value;
      if (!Object.hasOwn(ELSEWHERE, type)) expect(EVENT_TYPES).toContain(type);
    }
  });
});

describe("what everyone in a shared session gets", () => {
  it("has nothing of the owner's plan, costs, folders or accounts", () => {
    const shape = JSON.stringify(currentShape());

    for (const field of ["costUsd", "resetsAt", "window", "folder", "agentSessionId", "account"]) {
      expect(shape).not.toContain(`"${field}"`);
    }
  });
});

describe("bodySize", () => {
  it.each(["plain", "naïve", "漢字", "👋🏽", "\ud800", '"\n'])("counts the bytes of %j", (text) => {
    expect(bodySize({ text })).toBe(Buffer.byteLength(JSON.stringify({ text })));
  });
});

function count(type: RegExp): number {
  return STORY.filter((event) => type.test(event.type)).length;
}

describe("the example session", () => {
  it("is in order, with every question closed and every turn ended", () => {
    expect(STORY.map((event) => event.seq)).toEqual(STORY.map((_, index) => index + 1));
    expect(count(/^turn\.started$/)).toBe(count(/^turn\.ended$/));
    expect(count(/^(?:permission\.request|question\.asked)$/)).toBe(count(/\.answered$/));
  });
});
