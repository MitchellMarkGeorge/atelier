# Driving Codex from Atelier

What was found on 29 December 2026 about adding Codex as a second agent, and what it asks of the adapter interface. Codex stays after v1 in the [implementation plan](implementation-plan.md); this is the groundwork.

## In short

- Codex can be driven the way the design needs. Its own interface for other apps, `codex app-server`, covers sessions, turns, approvals, plans, questions, helpers, accounts and limits.
- Of the 18 abilities in `agent-core`, 13 were seen working on the real program, three of them only with work in the adapter. Four are expected to work but need a real model to prove. One is a no: an answer to a request cannot change what is run.
- Codex closes a folder to its file tool as well as to commands. Claude Code does not, so this is the first ability where the two agents differ in Codex's favour.
- Three things work differently from Claude Code and need work in the adapter, not in Codex: checking every action first, giving the reason for a refusal, and approving a plan.
- Nothing here has run against a real model yet. That needs a computer with Codex signed in, as workstream 1 did for Claude Code.

## How this was checked

Codex 0.180.0 was installed on Linux and its app-server was started for real. Its model was replaced by a small scripted stand-in, set as a model provider in a temporary Codex home, which answers with the tool calls a test asks for. So everything Codex does by itself was real: approvals, hooks, the sandbox, saved conversations, helpers. What the stand-in cannot show is how a real model behaves, such as whether it follows an instruction file or chooses to ask a question.

Each row below says which of the two it rests on.

- **Seen** means the real program did it in these tests.
- **Expected** means the interface is there and its messages were seen, but the ability depends on the model or was not tried to the end.

Codex's types were read from the program itself, with `codex app-server generate-ts --experimental`, not from the documentation. The two differ in places.

## How Codex is driven

- **One program, started by the adapter:** `codex app-server`, speaking JSON-RPC as one JSON object for each line on standard input and output. The adapter sends `initialize` with Atelier's name and version, then `initialized`.
- **Three kinds of message.** Requests from the adapter, such as `thread/start` and `turn/start`. Notifications from Codex, such as `item/started` and `turn/completed`. Requests from Codex that wait for an answer, such as `item/commandExecution/requestApproval`.
- **Thread, turn, item.** A thread is a conversation, a turn is one prompt and the work that follows, and an item is one message, command, file change or other step. These map onto the events in `protocol` with little loss.
- **One process can hold many threads.** The Claude Code adapter starts a process for each session. The Codex adapter can do the same at first, and share one process later without changing the interface.
- **Some of Codex's interface is marked experimental** and must be asked for in `initialize`. Atelier does not ask for it: see “Staying off the experimental interface”.
- **Types come from the installed version.** The adapter keeps a tested range of versions, checks everything it reads with Zod, and treats every field as optional, as the Claude Code adapter does.

## The abilities

| Ability                                                              | Codex              | Rests on | How                                                                                                                                                      |
| -------------------------------------------------------------------- | ------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gives summaries of its reasoning                                     | yes                | Seen     | A `reasoning` item carries the summary                                                                                                                   |
| Reports the tokens a turn used                                       | yes                | Seen     | `thread/tokenUsage/updated` gives the last turn and the total. No cost in dollars                                                                        |
| A running turn can be stopped, and the session carries on            | yes                | Seen     | `turn/interrupt` ended a turn in under a tenth of a second, and the next prompt was answered                                                             |
| A conversation carries on in a new process                           | yes                | Seen     | `thread/resume`, under the same id                                                                                                                       |
| A conversation can be taken back to an earlier point                 | yes                | Seen     | `thread/revert` drops a turn and all after it. The marker is the turn's id                                                                               |
| A conversation can be copied and carried on separately               | yes                | Seen     | `thread/fork`, which can also stop at a turn, so a copy from an earlier point is one call                                                                |
| Follows the project's instruction file                               | yes                | Expected | The file is `AGENTS.md`. `thread/start` lists the files it loaded                                                                                        |
| Asks before it acts, and follows the answer and its reason           | yes, with work     | Seen     | It asks, and allow and refuse are followed. A refusal carries no reason: see below                                                                       |
| An answer to a request can change what is run                        | no                 | Seen     | No answer to an approval carries a changed command                                                                                                       |
| Several requests can wait at once                                    | yes                | Seen     | Three waited together and were answered newest first                                                                                                     |
| Every action can be checked first, even when permissions are skipped | yes, with work     | Seen     | A hook before each tool call ran with approvals off, refused with a reason, and blocked when it failed. It cannot answer "ask": see below                |
| Plans without changing anything, and asks before it starts           | yes, with work     | Seen     | Plan mode gives a `plan` item. It does not stop changes by itself, and approval is not a request: see below                                              |
| Asks the person questions and reads the answers                      | yes                | Expected | In plan mode a question is a request that waits, and was seen. Outside it, a question is a message and the answer is the next prompt                     |
| Starts helpers, reports on each, and says which one is asking        | yes                | Expected | Each helper's start and end were seen, with a thread id of its own. A helper's requests carry that id                                                    |
| One helper can be stopped while the others carry on                  | probably           | Expected | `turn/interrupt` can name a helper's thread, and two other tools stop helpers that way. Not tried here on one still working                              |
| Commands can be kept out of a folder and away from a local port      | yes                | Seen     | A permission profile closed the folder, left the session's own folder open inside it, and blocked a local port                                           |
| Its own file tools can be kept out of the same folder                | yes                | Seen     | Its file tool was refused in the closed folder. Codex reads files through commands, so reading is covered by the row above                               |
| Can be started so it cannot write, run or connect                    | yes, nearly as put | Seen     | Read-only stopped writes, by command and by file tool, and connections. Commands that only read still run. MCP servers and web search must be turned off |

### Checking every action first

Codex has no callback for this. It has hooks: commands it runs before a tool call, which read the action as JSON and answer in JSON. The format is close to Claude Code's.

- **Refuse** works, and the reason reaches the agent. With the hook set to block on failure, a hook that crashes stops the action.
- **Allow** is an empty answer. An explicit "allow" or "ask" is not accepted.
- **Ask** therefore has to be done by the adapter. The hook is a small program that connects back to the adapter and waits. The adapter makes its own permission request, and answers the hook when the person has decided.
- **A hook must be trusted** before Codex runs it. Trust is recorded in the person's Codex settings, by a hash of the hook. The adapter can record it through `config/batchWrite`, which was seen to work.
- **A hook cannot be given for one thread.** Passed in `thread/start`, it was ignored. It has to be in a settings file or given when the program starts. Whether it can be given at start without touching the person's settings file is not yet known.
- Not yet tried: whether the hook also runs before file changes and MCP tools.

### The reason for a refusal

An approval is answered with accept or decline, and decline carries no words. The agent is told only that the person refused.

Two ways round it, both in the adapter: route every request through the hook above, whose refusal does carry a reason; or decline, then add the reason to the running turn with `turn/steer`. The first was seen to deliver the reason. The second was not tried.

### Approving a plan

- A turn started in plan mode ends with a `plan` item. There is no request to approve it. The adapter reports the plan as waiting, keeps the turn open from Atelier's side, and starts the next turn when the person answers: in plan mode again with their words if they refused, in the default mode if they approved.
- Plan mode is instructions to the model and not a lock. A command that wrote a file ran in plan mode. The adapter must also make the turn read-only, which a turn can ask for.

## How five other tools do it

Read from their repositories on 29 December 2026: T3 Code, Orca, Synara, Paradev and Xum, the same five the plan's tooling decisions were checked against. Their code was read, not run.

| Tool    | How it drives Codex                                                                                           | Processes                                      | Codex's types                                            | Tests without a model                        |
| ------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------- | -------------------------------------------- |
| T3 Code | `codex app-server` over standard input and output                                                             | One shared by many threads                     | Generated from Codex's schema, and every message checked | A fake server and 26 recorded sessions       |
| Orca    | The same for its chat. Its terminal panes run Codex's own interface and watch it through hooks                | One for each chat. Sharing is behind a setting | Written by hand, little checking                         | A scripted fake server and recorded sessions |
| Synara  | The same. Built on T3 Code's code                                                                             | One for each thread                            | Written by hand, little checking                         | Fake servers, no recordings found            |
| Paradev | Through a third-party bridge that itself runs `codex app-server`. An older adapter of its own, and a terminal | One for each chat                              | Written by hand in Zod, for part of the protocol         | Six recorded sessions and a recorder script  |
| Xum     | Not at all. It has its own agent loop and only uses the ChatGPT sign-in                                       | None                                           | None                                                     | A scripted model and recorded sessions       |

**Where they agree with what was found here**

- **The app-server is the way in.** Every tool that drives Codex uses it, over standard input and output, and every one asks for the experimental interface. None uses the Codex SDK for sessions.
- **Rewind** is `thread/turns/list` to find the turn, then `thread/revert`. Files are restored separately from the tool's own snapshots under private git refs, as Atelier's checkpoints do.
- **Fork** is `thread/fork`, stopping at a turn.
- **Questions come two ways.** A request that waits, and a message whose answer is the next prompt. T3 Code and Synara handle both, as proposed above.
- **A plan is carried out by a new turn** in the default mode that says to carry it out.
- **Trusting a hook.** Orca lists its hooks, writes Codex's own hash for each through `config/batchWrite`, and lists again to check. This is the way that was tried here.
- **Testing.** All of them replay recorded sessions or script a fake server. A scripted model behind the real program, as used here, is closer to the real thing than either and none of them has it.

**Where Atelier needs more than any of them does**

- **None checks an action before it runs.** Where hooks are used, in Orca and Paradev, they only report that the agent is waiting or done. A hook that decides is new ground.
- **None closes a folder.** No tool uses a named permission profile or a deny rule. They choose between Codex's three sandboxes and add writable folders.
- **None makes a plan turn read-only.** In T3 Code and Synara, plan mode with full access still sends the full-access sandbox, and only the prompt says not to change anything.
- **None passes on the reason for a refusal.** T3 Code comes closest: sending a message while a request waits declines it and adds the message to the running turn. That is the second way round described above, and shows it works.
- **None has a way to start Codex so it cannot change anything** beyond choosing the read-only sandbox.

**What they do that the adapter should copy**

- **Ask mode is the read-only sandbox** with approvals on, so that every write becomes a request. With the workspace sandbox, writes inside the folder are never asked about.
- **Full access is not the `never` policy** in T3 Code, because `never` also refuses prompts for browser and app access. It sends a policy that still lets those through, and accepts command requests itself.
- **"For this session" means the exact command** to Codex. T3 Code and Synara widen it themselves, and Synara widens it to full access for the rest of the thread. Atelier should keep Codex's narrow meaning and say so.
- **Send the permissions on every turn,** not only when the thread starts. A resumed or already loaded thread keeps its old settings otherwise.
- **Set `thread_unload_delay_secs` to 0.** Only one program may write to a thread, and Codex holds a thread for a while after it is let go. The error to recognise is "already has an active writer".
- **A minimum version, read from the handshake.** The floors in use are 0.105 to 0.160, with features switched on by version. T3 Code generates its types from Codex's schema at a pinned commit and checks every message, which is the model for `agent-codex`.
- **Give settings for one thread in `thread/start`,** such as environment variables for commands. Orca also gives hook settings when the program starts, with `-c`, which suggests Atelier's hook can be given that way too.

**What they found out the hard way**

- An interrupt sent just after `turn/start` can arrive before the turn exists. Wait for `turn/started` first.
- An interrupt does not settle requests that are waiting, and can leave a command running. Answer the requests first, and stop the command through the list of background terminals.
- `turn/completed` sometimes never arrives, after a review or when a command's end is lost. The adapter needs a way to notice.
- Token usage can arrive before the turn starts or after it ends. Turn times are in whole seconds.
- Output from commands and hooks can leak onto the program's output. A line that is not a message is skipped, not fatal.
- A turn's instructions from the app are not saved by Codex and must be sent again on resume. A fork does not keep the model.
- Adding to a running turn can drop the answer being written, and is refused while the conversation is being compacted.
- When a helper finishes, Codex does not wake a parent that has already ended its turn.
- Stopping one helper: Orca and Synara interrupt the helper's own thread. T3 Code does not offer it for Codex.

## Staying off the experimental interface

Decided on 29 December 2026: Atelier does not ask Codex for its experimental interface. Codex 0.180.0 was run again with it off.

| Still works                                                                                  | Lost                                                                  |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Threads, turns, items, every request Codex makes of the app, interrupt, adding to a turn     | Plan mode, which is chosen with an experimental field                 |
| Resume, fork up to a turn, rewind, the list of turns                                         | Questions that wait for an answer, which Codex only asks in plan mode |
| Closing a folder: the profile is given as settings in `thread/start`, and made the default   | Listing and stopping a command left running after an interrupt        |
| Read-only for one turn, model, effort, hooks, the settings methods, accounts, models, limits | Naming a profile for one turn. The whole thread has one               |

- **Plan mode becomes Atelier's own for Codex, or a no.** A turn can be made read-only and asked for a plan in words, and the next turn carries it out. Codex's own plan item and plan instructions are not used. Until that is built, the adapter declares no.
- **Questions** arrive only as messages, with the answer as the next prompt.
- **The hook** can be given when the program starts, so its definition stays out of the person's settings file. It still starts untrusted, and the flag that skips trust had no effect on the app-server. Trust has to be written through `config/batchWrite`, which does change the settings file.
- All four other tools that drive Codex turn the experimental interface on. Codex's own help also calls the whole app-server experimental, so a tested range of versions is needed either way.

## The Codex SDK

Read from `@openai/codex-sdk` 0.180.0. It does not fit.

- **The TypeScript SDK runs `codex exec` once for each turn** and reads its events. There is no long-lived session.
- **It cannot be asked anything.** There is no way to receive a permission request or a question, so a turn either never asks or fails where it would have. Atelier's Ask mode, held approvals and receipts have nothing to stand on.
- **Missing altogether:** stopping a turn other than by ending the process, fork, rewind, adding to a running turn, accounts, sign-in, limits and the list of models.
- **What it does have:** start and resume, the sandbox, settings passed through, so a closed folder and a hook would still work, and events for messages, commands, file changes, helpers and tokens.
- **The Python SDK is a different thing:** it drives the app-server, and is the fuller of the two. It is Python, so it is no use to the runner.
- OpenAI's own page sends custom clients that need approvals and streamed events to the app-server, and the SDK to automation and CI.

The SDK would suit one corner of Atelier: work that never asks, such as people's own agents and the first pass in review, which run read-only. One way of driving Codex is still simpler than two.

## What changes in `agent-core`

The interface holds up. These are the places where it assumes Claude Code.

- **A refusal's reason and a changed command** are two abilities for Claude Code and need different handling for Codex. `editablePermissionInput` stays a no. Atelier's "edit before allowing" must already be absent when an agent declares no, so nothing new.
- **Actions are named by Claude Code's tools.** A guard receives a tool name and its input. Codex's are a command, a patch, or an MCP call. The classes Ask, Edit, Run and Risky should be decided from a kind the adapter gives (reads, changes files, runs a command, calls a server, other), with the tool's own name kept only for showing.
- **Read-only** means "nothing that can write, run or connect". Codex's read-only still runs commands that cannot change anything. The meaning should become "cannot change anything or connect", which is what people's own agents and the first pass in review need.
- **File changes.** Codex reports each change with its diff, and one diff for the whole turn. The agent events have no file change of their own yet; the Claude Code adapter will need one too.
- **Models and effort.** `model/list` gives each model with its effort levels and a default. The interface has no model picker yet, for either agent.
- **A rule like rule 4.** Only `agent-codex` may mention Codex's methods, files and messages, with the same kind of lint entry `agent-claude` has.

## Accounts and limits

- `account/read` says whether the person is signed in, how (ChatGPT plan or API key), with the email and plan.
- Sign-in can be started through Codex in a browser or with a device code, or the person signs in with Codex's own command first. Atelier never takes the code itself.
- `account/rateLimits/read` and its notification give how much of each limit is used and when it resets, which maps onto the rate limit event.
- Codex's documentation says its app-server sign-in is for local and open-source applications and not for commercial or hosted services, and points those to a separate "Sign in with ChatGPT". Which of these Atelier is needs an answer before Codex is offered to people.

## Still open

- [ ] A computer with Codex signed in, to run the shared probes with a real model.
- [ ] Whether the hook's trust can be recorded without changing the person's Codex settings file. Its definition can be given when the program starts.
- [ ] Whether the hook runs before file changes and MCP tools.
- [ ] Stopping one helper that is still working. Two of the other tools do it by interrupting the helper's thread.
- [ ] Whether a real model asks questions outside plan mode in a form the adapter can hold a turn open for.
- [ ] The macOS sandbox. Everything here ran on Linux.
- [ ] The sign-in terms, above.

## Order of work

1. Add `agent-codex` beside `agent-claude`: the JSON-RPC connection, the adapter, and the turning of Codex's items into agent events. Keep the scripted stand-in model as the package's way to test without spending tokens.
2. Give it an `abilities` script and run the shared probes on a signed-in computer. This is the first real test of how generic the probes are.
3. Make the changes to `agent-core` above, for both agents at once.
4. Build the hook program and the plan and question handling, and run the probes again.
5. Accounts, models and limits, when the interface has them.
