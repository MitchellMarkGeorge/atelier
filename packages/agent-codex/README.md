# @atelier/agent-codex

Drives the person's own installed Codex, through `codex app-server`. It is the only package that knows Codex's commands, settings and messages. The rest of Atelier sees the adapter interface in `@atelier/agent-core`.

It is a first version, and Codex is not in v1. What was found out before it was written is in [docs/codex-integration.md](../../docs/codex-integration.md).

## What has been tried, and what has not

- **Tried:** Codex 0.180.0 on Linux, with a stand-in for the model. The tests start the real program, and everything it does by itself is real: approvals, hooks, the sandbox, saved conversations and helpers. Every shared probe that needs no account gives the answer the adapter declares.
- **Not tried:** a real model, and macOS. A real model may not use an ability the adapter carries, or may use it another way. Until `pnpm --filter @atelier/agent-codex abilities --save` has run on a signed-in computer, this package has no `abilities` report and no column in `agent-testing/ABILITIES.md`.

## How it drives Codex

- **One program for each session,** speaking JSON-RPC, one message a line, on standard input and output.
- **Two hooks,** given when the program starts. One runs before every tool call and asks the app's check. The other runs when Codex is about to ask for approval, and asks the person from there, which lets a refusal carry its reason. A hook is a small program, `src/hook-client.ts`, that hands the action to the adapter over a socket and waits.
- **The person's Codex settings are not changed.** The hooks are the adapter's own, so each thread is started with the setting that lets them run without a record of trust. That setting covers every hook that is switched on, the project's own included.
- **A closed folder** is a permission profile passed with the thread. It holds for commands and for Codex's file tool.
- **A plan** ends Codex's turn with no request to approve it. The adapter reports the plan as waiting, and starts the next of Codex's turns when the person answers. To Atelier it is one turn.
- **A plan turn is held to reading** by Codex's rule that it asks before anything it does not know to be a plain read, with the hooks refusing every such request. Outside a closed folder the turn is also read-only to the sandbox.
- **A question** comes two ways: a request that waits, in plan mode, and a message whose answer is the next prompt. Both are reported as a question.
- **A helper** has a thread of its own, which Codex never announces. What it does is reported under the tool call that started it. Stopping one interrupts its thread.
- **A stopped turn's commands are ended too.** An interrupt by itself leaves a running command to finish.

## The experimental parts it uses

Codex marks some of its interface experimental, and the adapter asks for it. It uses two such parts, each sent only by a session that needs it. They are listed in `src/adapter.ts`, and adding a third is a decision to make on purpose.

- `collaborationMode` on a turn, for plan mode.
- `thread/backgroundTerminals/list` and `/terminate`, to end the commands an interrupt leaves running. If Codex refuses them, the turn is still stopped.

## What it declares as no

| Ability                                                      | Why                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| An answer to a request can change what is run                | No answer to Codex carries a changed command                                          |
| A command that failed before a pipe                          | Codex reports how the whole line ended                                                |
| Says when a saved conversation is open in another program    | Codex does not say                                                                    |
| Held approvals, with or without a helper                     | Not built. The check can say allow, refuse or ask                                     |
| A project's skills, hooks and commands; several repositories | Not built. Codex has its own places for these, and the adapter does not yet know them |
| MCP servers: holding, status, logos, questions               | Not built                                                                             |
| An API key in place of the sign-in                           | Not built                                                                             |

## Commands

- `pnpm --filter @atelier/agent-codex test` runs the tests. They spend nothing.
- `pnpm --filter @atelier/agent-codex abilities` runs the shared probes on your own Codex. It spends your plan or your key.

## One thing the shared probes cannot say

The probe for keeping file tools out of a closed folder counts tool results to know the agent tried. Codex refuses a change into a closed folder before there is a step to report, so that probe answers "not known". `src/adapter.test.ts` checks the file itself.
