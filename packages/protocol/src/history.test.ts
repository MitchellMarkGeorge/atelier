import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { EVENT_TYPES, EventRecord, PLANNED, readEvent } from "./event.ts";
import { breaks, breaksHistory, currentShape } from "./history.ts";
import type { Shape } from "./history.ts";

const folder = new URL("../history/", import.meta.url);
const shape: Shape = JSON.parse(await readFile(new URL("shape.json", folder), "utf8"));
const saved = (await readFile(new URL("events.jsonl", folder), "utf8"))
  .split("\n")
  .filter((line) => line !== "")
  .map((line): unknown => JSON.parse(line));

describe("events that were saved before", () => {
  it("are still accepted", () => {
    expect(breaksHistory(shape, currentShape())).toEqual([]);
  });

  it("are all on record", () => {
    // Run `pnpm --filter @atelier/protocol history` after adding a type or a field.
    expect(shape).toEqual(currentShape());
    const types = new Set(saved.map((event) => EventRecord.parse(event).type));
    expect([...types].toSorted()).toEqual(
      EVENT_TYPES.filter((type) => !PLANNED.includes(type)).toSorted(),
    );
  });

  it("are read with nothing lost", () => {
    for (const event of saved) expect(readEvent(EventRecord.parse(event))).toEqual(event);
  });
});

describe("breaks", () => {
  const older = z.object({
    name: z.string(),
    state: z.enum(["open", "closed"]),
    count: z.number().int().optional(),
    tags: z.array(z.object({ text: z.string() })),
    by: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("person"), id: z.string() }),
      z.object({ kind: z.literal("agent") }),
    ]),
  });
  const find = (newer: z.ZodType) =>
    breaks(z.toJSONSchema(older, { io: "input" }), z.toJSONSchema(newer, { io: "input" }));

  it("allows a new optional field, a new choice and a wider type", () => {
    expect(
      find(
        older.extend({
          note: z.string().optional(),
          state: z.enum(["open", "closed", "held"]),
          count: z.unknown().optional(),
          by: z.discriminatedUnion("kind", [
            ...older.shape.by.options,
            z.object({ kind: z.literal("atelier") }),
          ]),
        }),
      ),
    ).toEqual([]);
  });

  it.each([
    ["a field that is removed", older.omit({ count: true }), ".count: was removed"],
    ["a new field that is required", older.extend({ note: z.string() }), ".note: is now required"],
    ["a field that becomes required", older.required(), ".count: is now required"],
    ["a choice that is removed", older.extend({ state: z.enum(["open"]) }), '"closed" was removed'],
    ["a list of choices in place of text", older.extend({ name: z.enum(["a"]) }), "any value"],
    ["another type", older.extend({ name: z.number() }), ".name: type changed"],
    ["a shorter limit", older.extend({ name: z.string().max(5) }), "maxLength"],
    ["an emptiness that is refused", older.extend({ name: z.string().min(1) }), "minLength"],
    [
      "a change inside a list",
      older.extend({ tags: z.array(z.object({ label: z.string() })) }),
      ".tags[].text: was removed",
    ],
    [
      "a change inside a choice",
      older.extend({ by: z.discriminatedUnion("kind", [older.shape.by.options[1]]) }),
      ".by: a choice was removed",
    ],
  ])("finds %s", (_, newer, problem) => {
    expect(find(newer).join("\n")).toContain(problem);
  });
});
