import { z } from "zod";

import { EVENT_BODIES, EVENT_TYPES, EventHeader, PLANNED } from "./event.ts";

/**
 * Keeps old events readable. `history/` has every shape a saved event has had:
 *
 * - `shape.json` describes what this build accepts, as JSON Schema.
 * - `events.jsonl` holds saved events, one on a line. Lines are added and never changed.
 *
 * `pnpm --filter @atelier/protocol history` records an addition. It refuses a
 * change that breaks something older.
 */

export type Shape = { readonly [key: string]: unknown };

/** What this build accepts, for the header and for the body of each type that is written. */
export function currentShape(): Shape {
  const types = EVENT_TYPES.filter((type) => !PLANNED.includes(type));
  return {
    header: describeSchema(EventHeader),
    ...Object.fromEntries(types.map((type) => [type, describeSchema(EVENT_BODIES[type])])),
  };
}

function describeSchema(schema: z.ZodType): unknown {
  const { $schema: _, ...shape } = z.toJSONSchema(schema, { io: "input" });
  return shape;
}

function isShape(value: unknown): value is Shape {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}

/** What `newer` can no longer read of `older`. A type that is only in `newer` is an addition. */
export function breaksHistory(older: Shape, newer: Shape): string[] {
  return Object.entries(older).flatMap(([type, shape]) =>
    Object.hasOwn(newer, type) ? breaks(shape, newer[type], type) : [`${type}: was removed`],
  );
}

const LOWER = ["minimum", "exclusiveMinimum", "minLength", "minItems"];
const UPPER = ["maximum", "exclusiveMaximum", "maxLength", "maxItems"];
/** Words that are compared one by one below. Any other must stay as it was. */
const COMPARED = new Set([
  ...LOWER,
  ...UPPER,
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "const",
  "oneOf",
  "anyOf",
]);

/**
 * Lists what `older` accepts and `newer` does not, or no longer reads, with
 * where it is. An empty list means every older event can still be read.
 */
export function breaks(older: unknown, newer: unknown, at = ""): string[] {
  if (!isShape(older) || !isShape(newer)) {
    return JSON.stringify(older) === JSON.stringify(newer) ? [] : [`${at}: changed`];
  }
  // A schema with nothing in it accepts anything.
  if (Object.keys(newer).length === 0) return [];
  const found: string[] = [];

  const olderChoices = older["oneOf"] ?? older["anyOf"];
  const newerChoices = newer["oneOf"] ?? newer["anyOf"];
  if (Array.isArray(olderChoices) || Array.isArray(newerChoices)) {
    const choices = Array.isArray(newerChoices) ? newerChoices : [newer];
    for (const choice of Array.isArray(olderChoices) ? olderChoices : [older]) {
      if (!choices.some((other) => breaks(choice, other).length === 0)) {
        found.push(`${at}: a choice was removed or narrowed`);
      }
    }
    return found;
  }

  for (const word of LOWER) {
    const limit = newer[word];
    const before = older[word];
    if (typeof limit === "number" && !(typeof before === "number" && before >= limit)) {
      found.push(`${at}: ${word} was added or raised`);
    }
  }
  for (const word of UPPER) {
    const limit = newer[word];
    const before = older[word];
    if (typeof limit === "number" && !(typeof before === "number" && before <= limit)) {
      found.push(`${at}: ${word} was added or lowered`);
    }
  }

  const allowed = newer["const"] === undefined ? newer["enum"] : [newer["const"]];
  if (allowed !== undefined) {
    const before = older["const"] === undefined ? older["enum"] : [older["const"]];
    const values = Array.isArray(before) ? before : [undefined];
    for (const value of values) {
      if (!Array.isArray(allowed) || !allowed.includes(value)) {
        found.push(
          `${at}: ${value === undefined ? "any value" : JSON.stringify(value)} was removed`,
        );
      }
    }
  }

  const needed = strings(older["required"]);
  for (const name of strings(newer["required"])) {
    if (!needed.includes(name)) found.push(`${at}.${name}: is now required`);
  }
  const before = isShape(older["properties"]) ? older["properties"] : {};
  const after = isShape(newer["properties"]) ? newer["properties"] : {};
  for (const [name, shape] of Object.entries(before)) {
    // Zod drops a field it does not know without a word, so this would lose what was saved.
    if (!Object.hasOwn(after, name)) found.push(`${at}.${name}: was removed`);
    else found.push(...breaks(shape, after[name], `${at}.${name}`));
  }
  for (const word of ["items", "additionalProperties"]) {
    if (newer[word] !== undefined && newer[word] !== true) {
      found.push(...breaks(older[word], newer[word], `${at}[]`));
    }
  }

  for (const word of new Set([...Object.keys(older), ...Object.keys(newer)])) {
    if (!COMPARED.has(word) && JSON.stringify(older[word]) !== JSON.stringify(newer[word])) {
      found.push(`${at}: ${word} changed`);
    }
  }
  return found;
}
