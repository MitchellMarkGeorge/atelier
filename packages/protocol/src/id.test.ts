import { describe, expect, it } from "vitest";

import { SessionId, idTime, newId } from "./id.ts";

describe("newId", () => {
  it("gives an id its own schema accepts, and no other kind's", () => {
    expect(SessionId.parse(newId("session"))).toMatch(/^ses_[0-9a-z]{36}$/);
    expect(SessionId.safeParse(newId("turn")).success).toBe(false);
    expect(SessionId.safeParse("ses_1").success).toBe(false);
    expect(SessionId.safeParse(`${newId("session")}\n`).success).toBe(false);
  });

  it("sorts by time as text, also when the time gets longer", () => {
    const times = [0, 1, 31, 32, 1_767_000_000_000, 1_767_000_000_001, 2 ** 48];
    const ids = times.map((time) => newId("event", time));

    expect(ids.toSorted()).toEqual(ids);
    expect(ids.map(idTime)).toEqual(times);
  });

  it("does not repeat or count up within a millisecond", () => {
    const ids = Array.from({ length: 10_000 }, () => newId("event", 1_767_000_000_000));

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.toSorted()).not.toEqual(ids);
  });
});
