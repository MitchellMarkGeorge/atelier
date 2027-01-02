# protocol

What the parts of Atelier say to each other and what they save, in Zod. It depends on nothing else in this repository, and it reads the same in Node and in a browser.

| File             | What it has                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------ |
| `agent-event.ts` | What an agent's adapter reports while it works                                                               |
| `event.ts`       | What is saved: a plain header, and a body for each type of event                                             |
| `session.ts`     | A session as a list shows it, and a prompt in the queue                                                      |
| `loopback.ts`    | What the app can ask the runner on the same computer: input, output and errors                               |
| `socket.ts`      | The messages of the live stream, inside an `Envelope`                                                        |
| `error.ts`       | Every error, by a code that keeps its meaning                                                                |
| `id.ts`          | Ids: unique, in order of time as text, and impossible to guess                                               |
| `fixtures/`      | Example events for every type, and `STORY`, one whole session. Import them from `@atelier/protocol/fixtures` |

## Saved events

A session is a list of events that is only ever added to. What a screen shows is worked out from it.

- **Header and body are apart** because a shared session's body will be locked before it leaves the computer, and its header will not. Keep names, titles, folders and text out of a header.
- **Read a body with `readEvent`.** It gives nothing for a type it does not know, which a newer version wrote. Leave that event out and carry on.
- **Some things are not saved.** `tool.output` and `subagent.progress` are sent to whoever is looking, in `session.live`. The folder and the agent's own id for its conversation are kept with the session and not in an event, because people a session is shared with get every event. For the same reason the owner's plan limits, what a turn cost, and what a program said as it failed are in no event.
- **`PLANNED` types** are drawn by screens and written by nothing yet. They can still change.

## Changing an event

People keep their sessions, so anything that was ever saved must still be read. You may add a type, an optional field or a choice. You may not remove, rename or narrow anything.

1. Make the change, and add an example to `fixtures/examples.ts`.
2. Run `pnpm --filter @atelier/protocol history`. It adds to `history/`, or refuses and says what can no longer be read.

The tests fail when something in `history/` can no longer be read, and when an addition is not recorded there. Never edit `history/` by hand.
