# Driving Codex from Atelier

What was found on 29 December 2026 about adding Codex as a second agent, and what it asks of the adapter interface. Codex stays after v1 in the [implementation plan](implementation-plan.md); this is the groundwork. A first adapter was written from it on 2 January 2027: `packages/agent-codex`. “The adapter” below says what building it changed.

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

- **Two hooks matter.** One runs before every tool call. The other runs when Codex is about to ask for approval, before the app is asked.
- **Both were seen to run before commands and before file changes.** Codex's source says they also run before MCP tools.
- **Refuse** works from either, and the reason reaches the agent. With a hook set to block on failure, a hook that crashes stops the action.
- **Allow** from the first hook is an empty answer. An explicit "ask" is not accepted. The second hook can answer allow or refuse, with words.
- **Ask** therefore has to be done by the adapter. The hook is a small program that connects back to the adapter and waits. The adapter makes its own permission request, and answers the hook when the person has decided.
- **Neither hook can change what is run** in a way Atelier can use, so an answer still cannot edit the command.
- **The person's Codex settings are left alone.** The hooks are given when the program starts, and each thread is started with the setting that skips hook trust. This was seen to work, with the experimental interface off. That setting skips trust for every hook that is switched on, the project's own included, so the alternative is to list the hooks, read Codex's hash for each, and give those hashes at start instead.

### The reason for a refusal

An approval is answered with accept or decline, and decline carries no words. The agent is told only that the person refused.

The way round it is the second hook above. It runs before the app is asked, so the adapter shows the request from there, and a refusal goes back with the person's words. This was seen: the app-server never asked, and the agent was told "The owner said: …".

Other tools use two weaker ways. T3 Code and Paseo decline and add the person's message to the running turn. Vibe Kanban cancels the turn and sends the reason as a new one. Neither works for a helper, which cannot be sent input.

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

## Eleven more tools, and Codex's own source

Read on 29 December 2026, the same way: Vibe Kanban, CodexMonitor, Emdash, Paseo, Happy, 1Code, Crystal, AgentAPI, Claude Code UI, the codex-acp bridge, and OpenAI's Codex repository.

| Tool           | How it drives Codex                                                                   | Approvals reach the person       |
| -------------- | ------------------------------------------------------------------------------------- | -------------------------------- |
| Vibe Kanban    | `codex app-server`, a new process for each prompt                                     | Yes, with a reason by a new turn |
| CodexMonitor   | `codex app-server`, one process for everything                                        | Yes, allow or refuse only        |
| Paseo          | `codex app-server`, one process for each session                                      | Yes                              |
| Happy          | `codex app-server`, one process for each session                                      | Yes                              |
| codex-acp      | `codex app-server`, shared. It is the bridge Paradev, Emdash and others run           | Yes, as far as ACP can say it    |
| Emdash         | Codex's own terminal interface watched through hooks. Its chat goes through codex-acp | In the terminal, or the bridge   |
| 1Code          | An older ACP bridge built from Codex's code                                           | No. Every request is accepted    |
| Claude Code UI | The Codex SDK. The app-server only for forks and edits                                | No                               |
| Crystal        | `codex exec` for each turn. No longer maintained                                      | No                               |
| AgentAPI       | Codex's own terminal interface, read off the screen                                   | Only as text on the screen       |

**What this adds to the five above**

- **The app-server is what serious integrations use.** Every tool where the person can answer a request uses it, directly or through the bridge. Every tool that uses `exec` or the SDK has no approvals.
- **A bridge loses things.** Through ACP there is no reason for a refusal, permissions are all or nothing, and a client that cannot show a form sends back empty answers. 1Code shows the worst case: a library default that picks the first option, which for a command is "always".
- **Nobody decides from a hook, and nobody closes a folder.** Sixteen tools, none. These two remain Atelier's own.
- **Nobody makes a plan turn read-only.** Codex's source confirms plan mode is instructions and little else. 1Code and Vibe Kanban can both be in plan mode with full access.
- **Testing against a stand-in model is established.** codex-acp and Paseo both run the real program against a local fake of the model's API, as was done here.
- **Stopping one helper** works by interrupting its thread: Codex's code has no check against it, and codex-acp does it.
- **A helper cannot be sent input.** A new turn or an addition to one is refused for a helper's thread.
- **Helpers are not announced.** There is no `thread/started` for one. Its id comes from the item that reports it, and events for a thread the adapter has not heard of must be expected.
- **Events must be matched to their thread.** Vibe Kanban, Happy and Paradev's own adapter do not check which thread a turn's end belongs to, so a helper's can end the parent's.

**More quirks to handle**

- A thread has no saved file until its first prompt, so it cannot be resumed before then.
- After a resume, Codex sends unanswered requests again with the same ids.
- A request from Codex can carry the same id as one the adapter is waiting on. The two directions count separately.
- Many errors have no code and must be matched by their words.
- An unknown request must be answered with an error. A tool that ignores it leaves Codex waiting.
- Starting a thread in a folder can record that folder as trusted in the person's settings. Turning that off is experimental.
- The end of a turn carries at most the last message. State is built from the items.

## The experimental interface

Codex marks parts of its protocol experimental. An app asks for them with one field when it connects. With it off, Codex refuses those parts and everything else works.

**Decided on 2 January 2027:** Atelier asks for it, and uses two experimental parts and no more. An earlier decision, on 29 December 2026, was to stay off it. It was changed for these reasons.

- **Plan mode cannot be reached another way.** There is no setting for it, only the experimental field.
- **Every other tool is on it.** Of sixteen tools read, eleven use the app-server for sessions, and all eleven turn it on. So does every client of OpenAI's own.
- **The stable side promises nothing either.** Codex's repository has no policy on versions or breaking changes for the app-server, its help calls the whole command experimental, and `thread/rollback` was removed outright. A tested range of versions is needed either way.

**The two parts used,** each sent only by a session that needs it:

- `collaborationMode` on a turn, for plan mode. Questions that wait come with it.
- `thread/backgroundTerminals/list` and `/terminate`, to end the commands an interrupt leaves running. If Codex refuses them, the turn is still stopped.

**What was seen with it off,** on Codex 0.180.0, and so does not rest on it: threads, turns, items, every request Codex makes of the app, interrupt, resume, fork up to a turn, rewind, closing a folder through settings passed with the thread, read-only for one turn, model, effort and hooks. Closing a folder this way is allowed by Codex's code and is not a documented use.

## The Codex SDK

Read twice: `@openai/codex-sdk` 0.180.0 as published, and the version in Codex's repository on 28 December 2026, which is not yet released. Neither fits.

- **The published SDK runs `codex exec` once for each turn** and reads its events. It cannot be asked anything: `exec` refuses every approval and question by itself. It has no fork, rewind, accounts, limits or list of models.
- **The next SDK is rebuilt on the app-server.** It adds much of what was missing: adding to a running turn, helpers, saved threads, questions, a hook before each tool call, and undo for file edits.
- **It turns the experimental interface on,** with no way to turn it off. So do OpenAI's Python SDK, its terminal interface and `exec`.
- **It still does not answer Codex's approvals.** Its own documentation says a confirmation callback cannot "answer native approvals", and its way of confirming a tool call needs a fresh read-only thread and a dedicated Codex home.
- **It usually ends the program after each turn** and resumes the thread for the next one.

One other tool uses the SDK for its chat: Claude Code UI. Approvals never reach the person there, and its settings say so. Crystal ran `codex exec` directly, with the same result.

Atelier keeps its own connection to the app-server. The SDK is worth reading again when the rebuilt one is released, as a worked example of the same protocol.

## The adapter

`packages/agent-codex`, a first version, written on 2 January 2027. Its README says how it works and what it declares as no.

**How it was tested.** The package's tests start the real Codex 0.180.0 with a stand-in for the model, as the findings above did, and run the shared probes through the adapter. Every probe that needs no account gives the answer the adapter declares. This shows that the adapter carries each ability. It does not show that a real model uses it.

**What building it found**

- **A hook names a helper in a field of its own.** The thread a hook names is always the conversation's. The helper is in `agent_id`.
- **The hook that asks for approval does not name the tool call.** The two hooks are matched by what is run.
- **An interrupt leaves the turn's command running.** This is the quirk other tools reported, and it was seen: a stopped helper's file still appeared. The adapter lists and ends the thread's commands after every interrupt.
- **A command is handed back unfinished after about ten seconds.** A model has to wait for a long command on purpose. The stand-in does.
- **A read-only profile could not be used for a plan turn in a closed folder.** Codex failed to load the project's instructions under it, with "Permission denied", in every form of the profile that was tried. The same profile with the folder writable works. So a plan turn there keeps the folder's own profile, and is held to reading by the hooks: Codex asks before anything it does not know to be a plain read, and while a plan is being made every such request and every use of its file tool is refused. This is weaker than a sandbox, because it rests on what Codex counts as a plain read.
- **A refused file change leaves no step.** Codex refuses a change into a closed folder before there is anything to report. The shared probe for this counts tool results, so it answers "not known" for Codex. The probe needs another way to know the agent tried.
- **The probe for several requests at once does ask.** Reading three files outside the folder makes three requests that wait together.

**Not in this version:** held approvals, a project's own skills, hooks and commands, several repositories, MCP servers, an API key in place of the sign-in, and choosing a model. None of the changes to `agent-core` below has been made.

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
- **How other tools sign in.** T3 Code, Orca, CodexMonitor and codex-acp start the sign-in through the app-server. Synara, Paradev, Vibe Kanban, Paseo, Emdash, 1Code and Claude Code UI send the person to Codex's own `codex login`. Xum and Happy run their own sign-in to ChatGPT and hold the tokens themselves, which Atelier should not do.
- **Several accounts** are done with a separate Codex home folder for each, in Orca, Synara, Paradev and Paseo.
- **Stable sign-in kinds** are an API key, ChatGPT in a browser, and ChatGPT by device code. Handing Codex tokens the app holds is experimental, and marked in the source as for OpenAI's own use.
- The note about commercial and hosted services is on the documentation page only. Nothing in Codex's repository says it.
- Codex's documentation says its app-server sign-in is for local and open-source applications and not for commercial or hosted services, and points those to a separate "Sign in with ChatGPT". Which of these Atelier is needs an answer before Codex is offered to people.

## Still open

- [ ] A computer with Codex signed in, to run `pnpm --filter @atelier/agent-codex abilities --save`. Until then Codex has no column in the abilities table.
- [ ] The macOS sandbox. Everything here ran on Linux.
- [ ] Why a read-only profile in a closed folder cannot load a project's instructions. With an answer, a plan turn there can be read-only to the sandbox too.
- [ ] Whether a real model asks questions outside plan mode in a form the adapter can hold a turn open for.
- [ ] Whether the hook runs before MCP tools. Codex's source says so; not tried.
- [ ] The setting that lets the adapter's hooks run also lets a project's own hooks run without the person's review. The narrower way is to give Codex's hash for each of the adapter's hooks.
- [ ] The sign-in terms, above.

## Order of work

1. ~~Add `agent-codex`: the connection, the adapter, the hook program, plans and questions, and the stand-in model for tests.~~ Done on 2 January 2027.
2. Run the shared probes on a signed-in computer, and on macOS. This is the first real test of how generic the probes are.
3. Make the changes to `agent-core` above, for both agents at once.
4. A project's own skills, hooks, commands and MCP servers, and held approvals.
5. Accounts, models and limits in full, when the interface has them.
