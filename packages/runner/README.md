# runner

The program in the background that holds sessions and drives agents. It depends only on `protocol` and `agent-core`. Whoever starts it hands it a store, the agents and the rules an agent is started under.

| File         | What it has                                                                  |
| ------------ | ---------------------------------------------------------------------------- |
| `runner.ts`  | `startRunner`: every request in the loopback contract, each done once        |
| `session.ts` | One session's worker: its queue, its turn, what the agent asks, and recovery |
| `store.ts`   | What the runner needs from a database, in its own words                      |
| `layout.ts`  | Where things are in Atelier's folder                                         |

## How a change happens

Everything in a session happens in its own lane, one thing at a time:

1. **Save** the events, the session's state, the queue and the request id, all or nothing.
2. **Tell** whoever watches.
3. **Act:** start the agent, give it an answer, stop it.

So what is saved always says what should be running. After a crash, a saved turn with no agent behind it is one that was cut off, and `pickUp` decides what to do:

| What was going on                     | What happens                                                                                         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| The agent was at work                 | A new one carries on in the same conversation                                                        |
| The agent had not begun on the prompt | The prompt is sent again                                                                             |
| It waited for an answer               | It still does. Once answered, the agent carries on, and gets that answer if it asks exactly the same |
| A helper waited for an answer         | The question is closed and the agent carries on                                                      |
| Someone had pressed Stop              | The turn ends                                                                                        |
| It was the third crash in the turn    | It waits for a person                                                                                |

Stopping the runner on purpose is not counted as a crash.

## Where other things will go

- **Rules for an agent** come from `RunnerOptions.rules`, asked each time one is started. They are the adapter's own options: what its commands may not reach, which MCP servers are held, and a check before every action.
- **Projects, worktrees and checkpoints** belong between `turn.started` and the prompt, in `#advance`.

The tests are in `@atelier/runner-testing`, which runs them on every store with an agent that does what the test says.
