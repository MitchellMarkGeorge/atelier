# @atelier/agent-testing

Finds out what an agent can and cannot do, by trying it. The probes see only the adapter interface in `@atelier/agent-core`, so the same ones run on every agent. [ABILITIES.md](ABILITIES.md) has the result for each.

There is one probe for each ability in `ABILITIES`. Every probe runs, also for abilities the adapter does not declare, and what was seen is compared with what is declared:

| Seen      | Declared | Meaning                                                       |
| --------- | -------- | ------------------------------------------------------------- |
| works     | yes      | Fine                                                          |
| does not  | yes      | A bug in the adapter, or the agent changed. The command fails |
| works     | no       | The adapter can declare it. The command fails                 |
| does not  | no       | Fine: the agent cannot do this                                |
| not known | either   | The probe could not ask its question. Not held against anyone |

Models do not always do as they are asked. A probe that could not ask its question tries again, twice at most. One that got an answer never does, whatever the answer was.

Probes judge by what is on disk and by the events, not by what the agent says it did, except where its reply is the answer.

## Adding an agent

1. Write its adapter in `packages/agent-<name>`, and declare its abilities. Throw `Unsupported` for an option it has no way to honour.
2. Give the package an `abilities` script that calls `abilitiesCli` with the adapter, and with a `ProjectLayout`: where this agent keeps a project's skills, commands, hooks and servers. Leave out what it does not have. `packages/agent-claude/src/probe/abilities.ts` is an example.
3. Run it with `--save`, then run `pnpm abilities:table`. The agent gets a column.

## Adding an ability

Add it to `ABILITIES` in `@atelier/agent-core`. The type checker then asks for a probe here and an answer from every adapter. Keep to things a person or the runner would notice; how one agent does it belongs in that agent's own tests.

`src/fake.ts` is an agent that needs no model. The tests use it to check that the probes pass an agent that works and catch one that does not.
