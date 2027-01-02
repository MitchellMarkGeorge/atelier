import { z } from "zod";

/**
 * Ids are made where a thing is made, with no service to ask. One is a short
 * word for what it names, then the time in milliseconds, then 130 random bits:
 *
 *     ses_01kdz3m8q0 7c2v…   (without the space)
 *
 * Sorted as text they are in order of time. Two made in the same millisecond
 * have no order between them; a session's events are ordered by `seq`.
 * The random part is long enough that knowing one id, or when something was
 * made, does not help to guess another. An id is still not a permission.
 */
const KINDS = {
  session: "ses",
  event: "evt",
  turn: "trn",
  prompt: "prm",
  request: "req",
  person: "per",
  device: "dev",
  message: "msg",
  checkpoint: "chk",
  rollback: "rbk",
} as const;

export type IdKind = keyof typeof KINDS;
export type Id<Kind extends IdKind> = `${(typeof KINDS)[Kind]}_${string}`;

/** Crockford's base 32 in lower case: in order as text, and without i, l, o and u. */
const DIGITS = "0123456789abcdefghjkmnpqrstvwxyz";
const TIME_LENGTH = 10;
const RANDOM_LENGTH = 26;

/** In Node and in every browser. Declared here so the types of neither are needed: both read this file. */
declare const crypto: { getRandomValues(bytes: Uint8Array): Uint8Array };

/** Puts an id together. Only `newId` makes one that nobody can guess. */
export function idFrom<Kind extends IdKind>(kind: Kind, at: number, random: string): Id<Kind> {
  let time = "";
  for (let rest = at, place = 0; place < TIME_LENGTH; place += 1) {
    time = DIGITS.charAt(rest % 32) + time;
    rest = Math.floor(rest / 32);
  }
  return `${KINDS[kind]}_${time}${random.padStart(RANDOM_LENGTH, "0")}`;
}

/** Makes a new id. `now` is for tests. */
export function newId<Kind extends IdKind>(kind: Kind, now: number = Date.now()): Id<Kind> {
  let random = "";
  // 256 is a multiple of 32, so the remainder is as random as the byte.
  for (const byte of crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH))) {
    random += DIGITS.charAt(byte % 32);
  }
  return idFrom(kind, now, random);
}

/** When an id was made, in milliseconds since 1970. */
export function idTime(id: string): number {
  const start = id.indexOf("_") + 1;
  let time = 0;
  for (const digit of id.slice(start, start + TIME_LENGTH)) {
    time = time * 32 + DIGITS.indexOf(digit);
  }
  return time;
}

const REST = new RegExp(`^[${DIGITS}]{${TIME_LENGTH + RANDOM_LENGTH}}$`);

function idSchema<Kind extends IdKind>(kind: Kind) {
  return z.templateLiteral([`${KINDS[kind]}_`, z.string().regex(REST)]);
}

export const SessionId = idSchema("session");
export const EventId = idSchema("event");
export const TurnId = idSchema("turn");
export const PromptId = idSchema("prompt");
/** Made by whoever asks for a change, once for each time a person asks. Sent again with the same id, it is not done again. */
export const RequestId = idSchema("request");
export const PersonId = idSchema("person");
export const DeviceId = idSchema("device");
export const MessageId = idSchema("message");
export const CheckpointId = idSchema("checkpoint");
export const RollbackId = idSchema("rollback");

export type SessionId = z.infer<typeof SessionId>;
export type EventId = z.infer<typeof EventId>;
export type TurnId = z.infer<typeof TurnId>;
export type PromptId = z.infer<typeof PromptId>;
export type RequestId = z.infer<typeof RequestId>;
export type PersonId = z.infer<typeof PersonId>;
export type DeviceId = z.infer<typeof DeviceId>;
export type MessageId = z.infer<typeof MessageId>;
export type CheckpointId = z.infer<typeof CheckpointId>;
export type RollbackId = z.infer<typeof RollbackId>;
