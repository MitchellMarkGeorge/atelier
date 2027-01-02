import type { z } from "zod";

/**
 * A field Codex may leave out or send as null. Both are read as missing, so
 * the rest of the adapter has one thing to check for.
 */
export const maybe = <T extends z.ZodType>(schema: T) =>
  schema.nullish().transform((value) => value ?? undefined);
