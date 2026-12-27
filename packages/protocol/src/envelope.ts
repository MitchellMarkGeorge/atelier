import { z } from "zod";

/**
 * The protocol version this build speaks. Both ends state theirs when a socket
 * opens, so an older runner keeps working against a newer service.
 */
export const PROTOCOL_VERSION = 1;

/**
 * Every message on a runner or client socket has this shape. The body is
 * checked separately, by the schema registered for its `type`.
 */
export const Envelope = z.object({
  /** Protocol version of the sender. */
  v: z.number().int().positive(),
  /** Unique id of this message, made by the sender. */
  id: z.string().min(1),
  /** What the message is, such as `session.create`. */
  type: z.string().min(1),
  body: z.unknown(),
});

export type Envelope = z.infer<typeof Envelope>;

/** Wraps a body in an envelope at the current protocol version. */
export function envelope(id: string, type: string, body: unknown): Envelope {
  return { v: PROTOCOL_VERSION, id, type, body };
}
