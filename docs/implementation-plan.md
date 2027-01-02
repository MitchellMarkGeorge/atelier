# Atelier v1 implementation plan

The plan for building the first version of Atelier, as of 28 December 2026. It mentions a product spec, a technical design and outlines for sharing and review; those are not in this repository. Where the plan and the code disagree about how something is set up, the code is right.

## At a glance

V1 is fifteen workstreams in three tracks: what runs on the computer, the interface, and the hosted service. The first eight milestones give one person a complete product, from install to a merged pull request; the rest add sharing and review.

```mermaid
flowchart LR
  w0["0 · Repository, tooling and CI"]
  w1["1 · Claude Code tests"]
  w3["3 · Protocol and contracts"]
  w4["4 · Runner core and storage"]
  w5["5 · Git and session folders"]
  w6["6 · Claude Code adapter"]
  w9["9 · Commit to merged"]
  w11["11 · Encryption and sharing"]
  w2["2 · Design system"]
  w7["7 · Desktop shell"]
  w8["8 · Solo session screens"]
  w12["12 · Web app"]
  w13["13 · Review between people"]
  w10["10 · Accounts, sync and relay"]
  w14["14 · Packaging, updates and release checks"]

  w0 --> w1 & w2 & w3
  w1 & w3 --> w4
  w3 --> w10
  w4 --> w5 & w6 & w7 & w8
  w2 --> w8
  w5 & w8 --> w9
  w8 & w10 --> w11
  w11 --> w12
  w9 & w12 --> w13
  w7 --> w14
```

The three tracks are the computer (1, 3, 4, 5, 6, 9 and 11), the interface (2, 7, 8, 12 and 13) and the hosted service (10). An arrow means the second workstream needs the first. Some can start early: the screens (8) begin against recorded sessions, before the runner is finished. The Claude Code tests gate the runner work, because the design rests on their answers. The design system waits for nothing but the repository, and the accounts service only for the contracts.

## What v1 includes

V1 is the first release in the product spec’s roadmap: one person can go from install to a merged pull request, share that session with others, and have it reviewed. It runs on macOS and Linux with Claude Code as the only agent.

| In v1                                                                                                                                | After v1                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Desktop app, runner on the owner’s computer, Claude Code                                                                             | Codex and Antigravity                                                   |
| Projects with one or several repositories, separate copies, My folder, Run in my folder                                              | Cloud and shared runners, live preview                                  |
| Checkpoints and rollback, permissions, MCP servers, terminal tab, split panel                                                        | Two sessions side by side, a session in its own window                  |
| Commit, push, pull request and merge detection with the user’s own GitHub access                                                     | The GitHub app, review comments coming back from GitHub                 |
| Bringing in Claude Code sessions, carrying on with a branch or pull request                                                          | Bringing in sessions from other agents                                  |
| Optional account: GitHub, Google or email                                                                                            | Organizations and teams, single sign-on                                 |
| Sharing by mention, email or link, end-to-end encrypted, read in a browser                                                           | Slack and Linear                                                        |
| Messages, comments, suggestions the owner sends to Claude, the shared Summary, and people’s own agents, alone and in shared sessions | A team agent on a company’s account                                     |
| Review between people, the checked Summary and Claude’s first pass                                                                   | Asking a team for review, handling a review automatically, review rules |

People’s own agents were placed in v1 on 27 December 2026. Slack and Linear after v1 is still to be confirmed.

## Tooling decisions

Three choices change from the technical design: tRPC replaces oRPC, Oxlint and Oxfmt do linting and formatting, and the design system is built first in Storybook. Each was checked against five open-source tools of the same kind, read from their repositories on 27 December 2026.

| Tool    | Requests between parts            | Lint and format                                            | Storybook            |
| ------- | --------------------------------- | ---------------------------------------------------------- | -------------------- |
| T3 Code | Effect’s own RPC                  | Oxlint and Oxfmt through Vite+, with its own Oxlint plugin | No                   |
| Orca    | Its own RPC                       | Oxlint and Oxfmt                                           | No                   |
| Synara  | Effect, Hono                      | Oxlint and Oxfmt                                           | No                   |
| Paradev | tRPC, also inside the desktop app | Biome                                                      | Yes, 735 story files |
| Xum     | oRPC                              | Oxlint, ESLint and Prettier                                | Yes, 157 story files |

**tRPC in place of oRPC.** It has the largest community of the three options, and Paradev runs it in the same places Atelier needs it: a hosted API and a desktop app talking to a local service. Effect’s RPC would mean writing the whole codebase in Effect.

- **Where it is used:** requests from the app to the runner’s loopback server, and requests from clients and runners to the hosted backend. Both run on Fastify.
- **Where it is not used:** the live event stream stays on Atelier’s own WebSocket messages, so runner, service and clients share one stream format.
- **Contracts** stay as Zod schemas in the protocol package. tRPC routers import them.
- **What is given up:** oRPC produced an OpenAPI description from the contract. V1 has no public API and no runner in another language, so nothing needs it yet. Because the schemas are plain Zod, a REST layer can be added later.

**Oxlint and Oxfmt.** Orca and Synara use exactly this pair. Oxlint runs with type-aware rules. Two tools show how to enforce house rules with it: T3 Code ships its own Oxlint plugin, and Orca has a separate Oxlint configuration for its design system. Atelier does both, for the six package rules and for the rule that only the ui package may name a colour or size.

**Storybook.** Paradev and Xum both build their interface in it. Atelier’s design system already describes every component with its states, so each state becomes a story. Workstream 2 covers it.

**One addition:** Turborepo on top of pnpm, to cache builds and tests per package. Paradev and Synara use it. It can be left out without changing anything else.

**Changed on 27 December 2026,** after work began. The repository is the record of how each is set up.

- **Styling:** no Tailwind. The ui package uses CSS Modules on CSS variables that carry the design tokens, with a global reset.
- **Components:** Base UI supplies behaviour. shadcn/ui is the reference for each component’s parts and options, not a dependency.
- **Sign-in:** BetterAuth in place of a managed identity provider, so users live in Atelier’s own database.
- **New packages:** created with Turborepo’s generator.
- **Package rules:** Oxlint’s import restrictions, with no separate rules file or script.
- **Screenshot tests:** dropped for now. The lint rule for design tokens waits until a package outside ui has styles to check.
- **Code, files and diffs:** drawn with @pierre/diffs, and the file tree with @pierre/trees. Markdown uses react-markdown. A sanitizer for HTML in agent output is still to add before real sessions are shown.
- **The message box:** a Tiptap editor whose value stays a plain Markdown string.
- **First versions with parts still to add,** each waiting on a component that does not exist yet: DiffView (history, several pull requests and repositories, the places a review needs, conflicts, comment threads, keyboard moves, the too-large state); FileViewer (line comments); Message (grouping and folding, source chips); TimelineStep (the held state, the Worklog’s detail control); Avatar (presence); PromptComposer (mentions and commands, permission mode, the context ring, running processes, the subagents menu, banners, the Home variant with its pickers, the comment composer).
- **Setup and accounts:** the screens follow their Figma pages. An account can come from GitHub, Google or a code by email, where the design draws GitHub alone. Computers are rows on the Account page. A card for each (RunnerCard), and pairing one with a code, wait until after v1 with cloud and shared computers.
- **Still to add to the panel:** dragging a tab to split or reorder, and the sidebar over the page on narrow windows.
- **Motion:** still unless something is happening. Menus, tabs, the panes, a turn's steps, what the agent asks, resolved comments, the queue, a sent prompt, the agent connecting, and the message box going from Home into a session all move, for 150 to 200 ms (400 for the line to an agent). Numbers do not roll. It is CSS on Base UI's states, React's ViewTransition for the message box, and @formkit/auto-animate for the queue. The app has to change from Home to a session inside `startTransition`.
- **Compared with Figma** on 29 December. Colours and type match. What had strayed was put back: the diff tints, the agent's working outline, the status line, the setup drawing, the unread count, and the sidebar's foot without an account. **Drawn and needed for v1:**
  - _New components:_ all built, each with its stories. The last were what is left after a merge, a running process and Run in my folder, the panel that opens a pull request in each repository, the checked Summary, and the first pass.
  - _Pages made of parts that exist, built with the app in workstream 8 or 12 and with no stories of their own:_ the Inbox beside a preview, in groups; search and archived sessions; the Reviews settings; making and editing an agent; theme cards; notifications; the shortcut list; the Add project dialog; the pages an invitation opens, their dead ends, the recovery code and approving a browser.
  - _New states of what exists:_ notices for a rate limit, a plan's limit and a nearly full context; finding in a session; recovery and reports after a crash; asking before archiving or deleting.

## Workstream 0: Repository, tooling and CI

One repository where a new package costs minutes and every rule is checked by a machine. Nothing depends on anything before it.

**Set up**

- pnpm workspace with `apps` and `packages`, one pinned Node version, and a shared version catalog for dependencies.
- TypeScript in strict mode with project references, so each package is type-checked on its own.
- Turborepo tasks: `build`, `typecheck`, `lint`, `fmt`, `test`, `storybook`.
- Oxfmt for formatting, with a format check in CI.
- Oxlint with type-aware rules, and warnings treated as errors in CI.
- Vitest for unit tests and Playwright for browser and Electron tests.
- A package template: `package.json`, `tsconfig`, an empty test, and an entry in the rules below.

**Rules checked automatically**

1. protocol depends on no other Atelier package.
2. runner depends only on protocol and agent-core.
3. server never depends on runner, an agent package, or the part of crypto that unlocks sessions.
4. Only agent-claude mentions Claude Code’s own commands, files or messages.
5. app reaches the computer only through client-runtime.
6. Nothing outside ui uses a colour, size or corner that is not a design token.

Rules 1 to 5 are import restrictions in the Oxlint configuration, plus a check that each `package.json` lists only allowed workspace dependencies. Rules 4 and 6 need a small custom Oxlint plugin.

**CI**

- On every pull request: format check, lint, type check, unit tests and build, on macOS and Linux.
- Only what a change affects is run, through Turborepo’s cache.
- A secret scanner, and automated dependency updates.
- Later workstreams add their own jobs: Storybook checks (2), replayed agent sessions (6), store tests (4), Electron end-to-end tests (7 and 8).

**Done when** a pull request that breaks any of the six rules fails CI, and a new package can be created from the template and pass.

## Workstream 1: Claude Code tests

A command-line script that drives the user’s installed Claude Code and answers every open question the design rests on, before anything is built on those answers. It needs a test repository and a computer with Claude Code signed in. The minimum version is 2.1.349.

**Status on 29 December 2026:** run on Linux and on the owner’s Mac with Claude Code 2.1.358. Nearly every question applies to any agent, so they are now shared probes in `agent-testing`, one for each of 38 abilities, which see only the adapter interface. A new agent needs an adapter, and gets a column in `packages/agent-testing/ABILITIES.md`. For Claude Code, 34 work and 4 do not, the same on both systems. The four are: keeping its file tools out of a closed folder, loading hooks and MCP servers from several repositories, telling a failure behind a pipe, and holding an approval from a subagent. `packages/agent-claude/RESULTS.md` has every answer and the changes they ask of the design, which are not agreed yet.

Each test ends in a written result and a recorded session that later tests replay without spending tokens.

**Driving a session**

- Start in a folder, send a prompt, print normalised events, including reasoning summaries.
- Answer a permission request, with the tool and its input shown. Hold several at once.
- Resume a session, rewind it to an earlier point, and fork it.
- Confirm a hook before every tool call (PreToolUse) runs ahead of the permission mode and the allowed-commands list.

**What must survive being driven by another app**

- Instruction files, skills, hooks, slash commands, plan mode and the agent’s questions to the user.
- Subagents: each start, progress and end is seen; the one asking for permission is known; one can be stopped alone; a new prompt can run while they work.
- MCP servers: a project’s servers can be held until allowed; sign-in can be started; status, errors and a server’s questions reach the runner; logos can be fetched from the server or the registry.

**Accounts and limits**

- `claude auth status`, `claude auth login`, and the account fields in the initialize reply.
- Rate limit events during a turn. The Usage page and the limit notices show the last limits Claude Code reported and when. Asking for plan limits outside a turn is left out, because the Agent SDK marks that request as experimental.
- An API key in the environment overriding a subscription.

**Folders and safety**

- Several repositories under one folder: are each one’s instructions, skills, hooks and MCP servers loaded, and can the agent write to all of them?
- The sandbox: can it be on for one turn and off for the next? Can it block all of `~/atelier` except the session’s folder, and the runner’s loopback port, for file tools as well as commands?
- Can Claude Code be started so it truly cannot write, run commands or connect anywhere? This is needed for people’s own agents and for the first pass in review.
- Test results: can a passed run always be told from a failed one, including a piped command?

**Coming from Claude Code**

- Read saved sessions across versions, resume one in its original folder, and detect one that is open in a terminal.

**Done when** every question above has a written answer, and each “no” has an agreed change to the design. The first three packages exist: protocol, agent-core and agent-claude.

## Workstream 2: Design system and Storybook

The ui package, built and reviewed in Storybook before any screen is wired to a runner. It depends only on workstream 0. Its source is the design system artifact: the tokens, the guidelines, and a spec and preview for each component. Styling is CSS Modules on CSS variables, with Base UI for behaviour and shadcn/ui as the reference for structure. **Status on 28 December 2026:** the foundations, Storybook, the 27 basic components (Tier A) and the 13 conversation components (Tier B) are merged. Of Tier C, the code views (FileViewer, DiffView) and the thread group (Message, TimelineStep, CheckpointMarker, Avatar, HeldApproval, PromptComposer) are merged as first versions, and so is the shell and panel group (TopBar, AppSidebar, SplitPanel, TerminalTab, SessionShell). The onboarding and settings group, the sharing and review group and the whole screens are merged too. So are the screens for setup and accounts. The screens have been compared with their Figma pages and every new component they need is built. What is left is listed under Tooling decisions. In the code the surfaces on the window are called panes, not sheets.

**Step 1: tokens and theme**

- Turn `tokens.json` into CSS variables for light and dark: colour, type, spacing, radius, shadow, sizes and motion.
- Load the three typefaces: Bricolage Grotesque for the interface, Inter for what people and agents write, and the mono face for code.
- The lint rule that keeps raw colours and sizes out of other packages waits until a package outside ui has styles to check.

**Step 2: Storybook**

- A new app, `apps/storybook`, on Storybook with Vite. Stories live beside their components in ui.
- A toolbar for theme (light, dark), platform (Mac, Linux), window width and reduced motion.
- Accessibility checks on every story, to the WCAG 2.2 AA floor in the guidelines.
- Every story runs as a test in both themes in CI. Screenshot tests were planned and dropped for now.
- A built Storybook attached to each pull request, so designs can be reviewed without running the code.
- Docs pages generated from each component’s spec: purpose, anatomy, states, accessibility, what the consumer provides.

**Step 3: components, in three tiers**

| Tier | What                                                | Count    | Notes                                                                                                                                                                                                                                                                                |
| ---- | --------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A    | Basic components, modelled on shadcn/ui             | About 25 | Button, fields, Dialog, Tabs, menus, Command, Sidebar and the rest, with the changes the setup page lists                                                                                                                                                                            |
| B    | Conversation pieces, modelled on shadcn AI Elements | About 13 | Message scroller, Markdown, Reasoning, CodeBlock, Terminal output, TestResults, StackTrace, FileTree, Plan, Subagent, AgentPicker, Attachment, Sources                                                                                                                               |
| C    | Built for Atelier                                   | About 40 | SessionShell, AppSidebar, TopBar, PromptComposer, Message, TimelineStep, Worklog, CheckpointMarker, RollbackConfirm, HeldApproval, DiffView, CommentThread, RepoPicker, StartNotice, YourAgents, Welcome, TerminalTab, SplitPanel, SharePanel, McpServers, SettingsLayout and others |

Build order follows what the first screens need: Tier A, then the conversation (B and the thread parts of C), then the shell and panel, then onboarding and settings, then sharing and review.

**Step 4: every state is a story**

- Each state named in a component’s spec gets its own story: for example, YourAgents has looking, ready, not signed in, nothing installed, installing, needs an update, key rejected, signed out and offline.
- Components take plain data as props and know nothing of the runner. A shared set of fixtures, made from the sessions recorded in workstream 1, feeds the stories.
- Interaction tests cover keyboard paths: F6 between regions, the mention menu, the composer queue, moving a tab into a split.

**Step 5: whole screens**

- The seven key screens are composed as stories from the same components: a solo session, a shared session, dark, Home, the share flow, the rollback flow and the held approval flow. Onboarding and Settings follow.
- Each is compared with its Figma page before it is called done.

**Not in v1,** though designed: SideBySide and PreviewFrame.

**Done when** every v1 component in the inventory has stories for each state in its spec, in both themes, passing accessibility checks, and the key screens can be clicked through in Storybook with fixture data.

## Workstream 3: Protocol and contracts

The protocol package: one definition of every event and every request, in Zod, used by the runner, the backend and the clients. It starts with workstream 1 and grows with each workstream after it.

**Status on 2 January 2027:** what the runner needs is built: ids, saved events, the loopback contract, the socket messages, errors, the test for older events and the examples. Left for later: the hosted contract (workstream 10), the events for sharing and review, and a check that an older client still works, which matters once a client and a runner can be of different versions.

Decided while building it:

- **The header also has an id, a time and a turn.** A service needs the id to drop duplicates, and a turn's events have to be found without opening them. None of them says anything about the content.
- **Private things stay out of events altogether.** The session's folder and the agent's own id for its conversation are kept with the session, because people a session is shared with get every event.
- **What is only the owner’s business is in no event:** plan limits, what a turn cost, and what a program said as it failed. An event can say that a turn stopped at a limit, and no more.
- **The four permission modes are saved as the person chose them:** ask, allow edits, allow edits and commands, and plan. What an agent is told is worked out from that.
- **A step says what it does in words every agent shares:** read, change, command or tool, and what it acts on. Without that, screens would need the names of Claude Code’s tools.
- **A subagent’s progress is live only,** like a running command’s output. Its start and its end are saved.
- **Types that nothing writes yet** (file changes, checkpoints, rollbacks, the Summary, pull requests) have first shapes for the screens, and can change until a workstream writes them.

- **Ids.** Sessions, events, people and devices get ids made on the computer that are globally unique, sortable by time and impossible to guess.
- **Events.** One schema per event type, each with author, session, turn and sequence number. The first set: session, prompt, message, reasoning, tool call and result, file change, permission request and answer, plan, question, subagent, checkpoint, rollback, usage, error, summary, pull request. Sharing and review add theirs later.
- **Envelope.** Every socket message carries a protocol version, a message id, a type and a body. The version is agreed when a socket opens.
- **Split for encryption.** Each event has a plain header (session, sequence, author, type, sizes) and a body. From workstream 11 the body is encrypted, so the header is designed now.
- **Requests.** Input, output and error schemas for each operation, named for what it does (`session.create`, `rollback.propose`). tRPC routers in the runner server and the backend import them. The loopback contract and the hosted contract are separate.
- **Errors.** One error shape with a stable code, so the interface can say what went wrong and what still works.
- **Compatibility.** A test fails if a change breaks an older stored event or an older client. Stored events are never rewritten; new versions add fields.
- **Fixtures.** Example events for every type, shared with Storybook and with every package’s tests.

**Done when** the runner, a test client and Storybook all read the same recorded session through these schemas, and a breaking change to a stored event fails CI.

## Workstream 4: Runner core, storage and the loopback server

The background program that holds sessions, built so it can be driven by a test client with no interface at all. Packages: runner, runner-server, store-sqlite, store-testing. It depends on workstreams 1 and 3.

**Status on 2 January 2027:** storage, the session engine and the loopback server are built, and a test client runs a real session through them: milestone 3. The services inside the runner are not started.

Decided while building it:

- **The work to do next is part of the session’s state, not a list of its own.** A saved turn says what should be running. After a crash the runner compares that with what is running. A list of work can be added when something needs one, such as uploads.
- **A change names the event it was worked out from,** and is refused when the session has moved on. With one runner per data folder that is enough, so claiming a session waits until runners are hosted.
- **The lock is one the operating system holds,** so it goes with the runner however it ends. A file with a process id in it would stay behind after a crash and have to be guessed about.
- **Going back after a failed update uses a copy of the database,** made before it is changed. Work done since the copy is set aside and not deleted. A database changed by a newer version is never opened by an older one.
- **A request id is kept with a fingerprint of the request.** The same id with other contents is refused. A request that failed is not kept, so it can be sent again.
- **A question outlives a crash.** It stays open, and once a person answers, the agent is started again. The answer is used once, and only if the agent asks exactly the same thing. A helper’s question is closed instead.
- **A turn that fails holds the queue,** because the prompts behind it would most likely fail too. It goes on when the person says so or sends another prompt. After Stop, the next prompt starts at once.
- **An agent that cannot be started pauses the turn,** so the prompt is not lost.
- **Archiving stops the turn and keeps the queue.** Restoring does not start anything by itself.
- **An agent with nothing to do is ended after ten minutes,** and its conversation is carried on in a new one.
- **The engine’s tests have a package of their own,** runner-testing, with an agent that does what a test says. They run on every store.
- **Allow edits and commands still asks before commands.** A risky command has to ask in every mode, and nothing can tell a risky one until workstream 6 has the rules for actions. No mode skips permissions.
- **Allow edits lets simple file commands through as well,** such as `mkdir`, because Claude Code counts them as edits. Other commands ask. Seen live on 2 January 2027.
- **A change of mode counts from the agent’s next action,** also in a turn that is running. What it is asking already still waits. Seen live on 2 January 2027.
- **Approving a plan changes the session from plan to ask,** because that is what Claude Code does by itself. The session says so with an event.
- **Plan limits are kept in memory,** the newest for each, until the usage service saves them.
- **Live command output:** the runner passes it to whoever has the step open, but the Claude Code adapter does not report any yet.
- **The stream reads from the store until it is caught up, and only then passes events on as they happen.** A slow client goes back to being read to, so it loses nothing and the runner holds nothing for it.
- **A client says the last event it holds by number and by id.** After a backup is restored the two do not match, and it gets everything again.
- **A refused request is logged.** The technical design also wants it recorded in a session and shown to the owner. A request without the secret does not say which session it is about, so where to show it is still open.
- **The runner is a program of its own,** in `apps/runner-program`, which chooses the store and the agents. The desktop app starts it.
- **A command that was running when the runner died may be done twice.** The agent is told that it may have finished, and to check. Nothing outside the agent can know.
- **On Linux the sandbox needs bubblewrap and socat.** Without them no session starts, and the session says why. First run has to check for them (workstream 8).

**Storage**

- A small asynchronous storage interface in the runner’s own terms: commit a change, read events after a number, take the next prompt, claim a session.
- store-sqlite, on better-sqlite3, with migrations that can be rolled back after a failed update.
- An in-memory store for tests, and one set of tests that both stores must pass.
- The `~/atelier` layout: `sessions`, `settings.json` and `data`, with one runner per data folder, held by a lock.

**Session engine**

- Save first, then act: events, the session’s state, the next work to do and the request id are saved in one transaction before the runner starts an agent, takes a checkpoint or uploads.
- Request ids, so a repeated request is recognised and not run twice.
- Session states (active, ready, merged, archived) and a prompt queue that handles one turn at a time.
- A local identity for the computer’s user, shown as You.
- Recovery: after a crash, sleep or update, work carries on unless it was stopped or is waiting for an answer; after three crashes in one turn it waits for the user.
- Live command output goes only to a step that is open; the log keeps the final result.

**Loopback server**

- Fastify on 127.0.0.1 with a port chosen at each start; tRPC for requests, a WebSocket for the event stream.
- The port and a new secret reach the app through an inherited pipe, never an environment variable, argument or file.
- Every request needs the secret. A WebSocket opens with a ticket that works once and expires in seconds.
- Host and Origin checks, so web pages are refused.
- Tests that a web page, another program and a command run by the agent are each refused.

**Services inside the runner**

- **Secrets.** An interface for API keys and tokens, with no keychain library in the runner. The desktop app supplies the implementation: the runner asks it to lock and unlock each secret over their private channel, and keeps only the locked form in its data folder. An in-memory version is used in tests.
- **Small writing tasks.** One interface for titles, branch names, commit messages and pull request titles. Two implementations: the user’s agent on a small model, and text generators for Anthropic, OpenAI, OpenRouter and any OpenAI-compatible address. A failure falls back to the agent, then to a plain default.
- **Terminals.** Shells started with node-pty in the session’s folder, with saved output, a check for whether a command is still running, and a new shell under the old output after a restart.
- **Redaction.** Known secret formats are removed from text before it leaves the computer or is added to a prompt from a terminal.
- **Usage.** Tokens by turn, session, day, project and model, from what the agent reports.

**Done when** a test client can create a session in a plain folder, queue prompts, kill the runner mid-turn and see it carry on, with every loopback attack test refused.

## Workstream 5: Projects, git, session folders and checkpoints

Everything about where a session works and how its files are saved and restored. Packages: git and checkpoints, with project logic in runner. It depends on workstream 4. Every part is tested with one repository and with several.

**Projects**

- Add project takes any folder: one repository, several (found up to two levels down), or none.
- A repository is recognised by its remote address. One that appears later stays out until the user adds it.
- Settings and commands for each project: a project’s setting wins over the app’s, which wins over the built-in one.

**Starting a session**

- A session folder under `~/atelier/sessions`, by project and then session name, with one git worktree for each repository picked.
- The same branch name in every repository, starting as `atelier/<short-title>-<id>` and renamed once when the generated title arrives.
- All or nothing: if one worktree cannot be made, the others are taken down.
- The repository picker’s memory: all ticked the first time, none above eight, then the last choice.
- Adding a repository to a running session. None can be taken out.
- A folder without git: the session works in the folder, one at a time. At first only the chat can be rolled back there, not the files.

**What a copy leaves out**

- Detect uncommitted changes and offer to include them as the first checkpoint.
- Detect ignored files that look like settings, by name only, and copy them only on a yes. Follow `.worktreeinclude` without asking.

**Other places to work**

- **My folder:** the agent works in the user’s own folder. One session at a time, the agent’s changes tracked apart from the user’s, a wait if the user switches branch, and a move to a separate copy later.
- **Run in my folder:** the session’s changes are put in the user’s folder while the run command runs. What will change is saved and recorded first, so the folder can be put back after a crash.
- **Carrying on:** start from an existing branch, a pull request or an earlier session’s copy, with a fetch first and a new branch when the user cannot push.

**Checkpoints and rollback**

- A checkpoint before every turn: a snapshot of every worktree under private git refs, plus the agent’s context marker.
- Rollback restores all repositories or none, checks first that each can be restored, and leaves files a person edited since.
- Edits made outside a turn are noticed and recorded as the user’s.
- Limits to start with: 100 checkpoints for each session, removed when it merges.
- With several pull requests in one repository, which may be unrelated, a rollback follows the change: it returns the pull requests that prompt changed and any built on them. Separate changes stay unless the user ticks them. The technical design has the detail under Checkpoints and rollback.
- Every rollback offers two choices: Code and chat, or Chat only. Chat only rewinds the agent’s context and leaves every file as it is.

**Changes**

- Everything the session changed since it began, committed or not, for the whole session or one turn, grouped by repository. What it is compared with depends on where the agent works: a separate copy, My folder, a branch carried on with, or a folder without git. Changes brought in from the user’s folder get their own heading. The technical design lists each case under “What Changes shows”.

**Commands and clean-up**

- Setup and run commands for a repository or project, shown and allowed before first use and again when they change. Different ports for sessions running at once.
- Removing worktrees and checkpoint refs on merge or archive, and moving session folders to another drive.

**Done when** a session over two repositories can start, be checkpointed, be rolled back as one, and have its folder restored after the runner is killed during Run in my folder.

## Workstream 6: The Claude Code adapter and permissions

The only code that knows Claude Code. Packages: agent-core, agent-claude, agent-testing. It turns the results of workstream 1 into a tested adapter, and depends on workstreams 3 and 4.

**The adapter interface (agent-core)**

- Start, prompt, stop, resume, rewind and fork, plus the abilities an agent declares: reasoning summaries, context rewind, plan mode, subagents, token usage, editable permission input.
- The rest of Atelier asks for an ability and never for the agent’s name.

**Finding and checking the program**

- Find `claude` on the PATH or at a path the user sets, read its version, and refuse versions below the minimum.
- Offer Anthropic’s own installer, unchanged, when it is missing, and the update command when it is old.
- Sign-in: read `claude auth status`, start `claude auth login`, and never take a one-time code.
- An API key as the alternative: stored in the keychain and tested with one small call before it is called working.
- What the Your agents screen shows: plan, email, organization and sign-in expiry when reported; who pays, including a key that overrides a plan.

**Running a turn**

- Claude Code’s own system prompt is asked for by name. Without that the Agent SDK sends an empty one, as it did until 2 January 2027.
- Drive the user’s own program through the Agent SDK, pinned, with the user’s settings, skills, hooks, instruction files and MCP servers passed through.
- Turn Claude Code’s messages into protocol events: text, reasoning, tool calls, file changes, plans, questions, subagents, usage and rate limits.
- Model and reasoning effort pickers, applied from the next prompt.
- Resume from the saved session id after a crash; rewind the context with a rollback.

**Permissions**

- A hook before every tool call that classifies the action as Ask, Edit, Run or Risky, ahead of Claude Code’s own permission mode.
- A list of patterns that are always risky, and anything unclassifiable treated as risky.
- Claude Code’s sandbox set so commands cannot write outside the session’s folders or reach `~/atelier/data`, `settings.json`, other sessions or the loopback port.
- Permission modes, plan approval, deny with a reason, and receipts in the conversation.
- A request that outlives the process is kept and comes back, unless a subagent asked it.
- Git push hooks shown to the user before a push by the agent.
- Found by the Claude Code tests on 28 December 2026: the sandbox covers commands but not Claude Code’s own file tools. The hook must also refuse Read, Write and Edit on any path under the Atelier folder except the session’s own, and must be set to block if it fails.

**MCP servers**

- A project’s own servers stay off until the user has seen the command or address, and again when it changes.
- Settings: add, remove, sign in, status and output, and each tool set to allowed, ask first or off.
- In a session: turn a server off, show one that is failing, answer a server’s question, and fetch logos safely.

**Coming from Claude Code**

- Read Claude Code’s saved sessions, and resume one in its original folder.

**Testing (agent-testing)**

- Recorded sessions replayed through the whole runner in CI, with no tokens spent.
- One set of tests every adapter must pass, ready for Codex after v1. The set exists since workstream 1; the adapter is a first version with what the set needs.
- A scheduled job that runs a few real prompts against the newest Claude Code release and reports any change in its messages.

**Done when** the replayed sessions pass, a risky command is held in every permission mode, and a command that tries to read `~/atelier/data` fails.

## Workstream 7: Desktop app shell

The Electron program around the interface: windows, the runner’s lifetime, and what belongs to the operating system. App: desktop. It depends on workstream 4 for the runner and can start as soon as the loopback server answers.

- **Starting the runner.** Launch it as a child process, receive the port and secret through the pipe, and hand them to the window. Restart it if it dies.
- **The window.** No system title bar. On the Mac the window buttons sit in the sidebar’s header. On Linux they end the last strip, with a setting to use the desktop’s own title bar. Strips drag the window.
- **Safety.** The window’s page has no access to Node. It talks to the computer only through a small, typed bridge and the loopback server. A content security policy blocks remote scripts.
- **Running in the background.** Closing the window leaves the app in the menu bar or tray. Quitting stops the runner, and warns first if an agent or a terminal is working.
- **One copy.** A second launch brings the first window forward.
- **Links.** The `atelier://` scheme for finishing sign-in and for opening a session from a link.
- **Menus and shortcuts.** The Mac menu bar, the same commands under the account row on Linux, and the shortcut list from Settings.
- **Notifications** when a session needs the user, and a count on the Dock or tray.
- **Opening things elsewhere.** A folder in the user’s editor, terminal or file manager.
- **Settings on disk.** Read and write `settings.json`, and follow the system’s light or dark theme.
- **Updates.** Download in the background, ask before interrupting a working agent, back up the database, start the new version, and return to the old one with the backup if it does not start.
- **Keeping secrets.** Lock and unlock secrets for the runner with Electron’s built-in safe storage, which uses the system keychain. On a Linux computer with no secret store, Settings says keys are less protected there and how to fix it, and the app keeps working.

**Done when** the packaged app starts the runner, survives the runner being killed, stays in the tray when its window closes, and completes an update and a failed update on macOS and Linux.

## Workstream 8: The app screens for working alone

The components from workstream 2, wired to a real runner. Packages: client-runtime and app. It can start against a fake runtime that replays recorded sessions, so it does not wait for workstreams 4 to 6 to finish.

**client-runtime (no React)**

- One connection interface with two implementations: the loopback server now, the hosted service in workstream 12.
- A store that folds the event log into what the screens show: turns, steps, messages, checkpoints, changes.
- Reconnecting from the last sequence number held, and optimistic sending with the request id.
- tRPC’s client with TanStack Query for requests.
- A fake runtime that replays fixtures, used by Storybook, tests and early screen work.

**Screens, in build order**

| Step | Screen                  | What it covers                                                                                                                                           |
| ---- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | First run               | Welcome; sign up or log in, with Skip for now; Your agents with every state; quitting part-way returns to the same screen                                |
| 2    | New session             | Composer, project picker and Add project, branch and repository pickers, where Claude works, model and effort, permission mode, the start notices        |
| 3    | Conversation            | Streaming replies, steps as lines, reasoning, turn summary, plan, questions, change cards, subagents, errors, the status line, the prompt queue and Stop |
| 4    | Requests                | Permission requests and questions above the composer, receipts, deny with a reason                                                                       |
| 5    | Panel                   | Tabs for Plan, Changes, Worklog, Tests and Files; expand; hide; the split panel                                                                          |
| 6    | Checkpoints             | Markers in the thread, the rollback dialog, rolled-back steps kept and struck through                                                                    |
| 7    | Sidebar                 | Projects as folders, session rows with one state dot, search, pin, rename, archive with Undo, the session menu                                           |
| 8    | Terminal                | The terminal tab with xterm.js, Add to prompt, and the ask before closing                                                                                |
| 9    | Settings                | General and folders, New sessions, Agent and account, text generators, My agents, MCP servers, shortcuts, usage, privacy                                 |
| 10   | Coming from Claude Code | The import dialog, brought-in sessions in the sidebar, carrying one on                                                                                   |
| 11   | App health              | Runner stopped, offline, signed out, update ready, a missing session folder, empty states                                                                |

**Composer details that follow the first pass:** file mentions, the slash command menu, attachments and images, editing the queue, drafts kept for each session.

**Across every screen**

- Keyboard paths and screen reader behaviour from the accessibility floor in the guidelines.
- Layout at 1280px, below 1280px and below 900px.
- End-to-end tests in Playwright that run the packaged app against replayed sessions.

**Done when** a new user can install the app and, without a terminal, go from first run to a finished turn with a rollback, in a plain folder and in a project with two repositories.

## Workstream 9: Commit, pull request and merge

The last stretch of a solo session, using the user’s own git and GitHub access. No Atelier service is involved. It depends on workstreams 5 and 8.

- **Mark ready.** The owner’s agent writes the Summary: intent, decisions, what changed, what was tested. The owner can edit it.
- **Commit.** One panel for every repository that changed, with a message proposed for each. In My folder, the user’s earlier changes start unticked.
- **The user’s git setup applies:** identity, signing and hooks. A setting says whether commits credit the agent.
- **Push** with the user’s credentials. Hooks that would run are shown first when the agent pushes.
- **Pull request.** Through the GitHub command-line tool when it is installed and signed in; otherwise GitHub’s new pull request page opens with the title and Summary filled in.
- **Several repositories.** One pull request for each that changed, opened together and linked to each other. If one fails, the others stay and the session says which is missing.
- **Merge detection.** Polling every few minutes while the app is open, with “1 of 2 merged” until the last one lands.
- **Clean-up.** On merge the worktrees and checkpoints go and the conversation stays. Nothing in the user’s own folder is removed.
- **Carrying on with a pull request.** Commits go to its branch, and the session says so.
- **If time allows:** draft pull requests, and check results shown in the session.
- **Several pull requests in one repository.** A session holds a list. How the work is split is left to Claude and the owner; Atelier has no command for it. The runner adds a pull request when Claude opens one, when the user opens one from the session’s terminal, or when its branch was made in the session. The user can add one by its link or take one out. Checks and reviews are watched on all of them, one built on another says so, and clean-up waits until every one is merged or closed.
- **Changes with several pull requests.** There is no combined view. Changes shows one pull request at a time, comparing its branch with the branch it goes into, from the local copy.

**Done when** a session over two repositories reaches two linked, merged pull requests and cleans up, with and without the GitHub command-line tool.

## Workstream 10: Backend: accounts, sync and relay

One Node app and one Postgres database. App: server. It depends only on workstreams 0 and 3, so it runs beside the runner work. It is built in two parts, because the first is needed for the solo release and the second only for sharing.

**Foundations**

- Fastify with tRPC for requests and `ws` for live connections; Postgres with Drizzle; one region on a managed host (Render proposed, prices still to check).
- Sign-in and sync are separate modules with separate contracts and tables, inside the one app.
- Deploys with migrations, daily backups with a tested restore, structured logs, error reporting, uptime checks and rate limits.

**Part A: accounts (ships with the solo release)**

- Sign-in built on BetterAuth, with users, sessions and organizations in Atelier’s own Postgres through its Drizzle adapter: GitHub, Google, or a code sent by email. People who arrive two ways with the same verified email are one person.
- Desktop sign-in through the system browser with PKCE, returning through `atelier://`; refresh tokens in the keychain.
- A user record and a personal organization on first sign-in.
- Runner pairing by device code, through BetterAuth’s device authorization plugin, with a credential of its own that can be revoked from the web app. This and the desktop sign-in are tested first.
- A test that signing in sends nothing about local sessions, not even that they exist.

**Part B: sync and relay (for sharing)**

- **Runner connection.** One outbound WebSocket from each runner. Events are numbered, acknowledged and resent after a reconnect; duplicates are dropped by id.
- **Client connections.** Subscribe from the last sequence number held, receive live events, page older history on scroll.
- **Event store.** Plain headers and encrypted bodies in Postgres. Large payloads and file contents in object storage (Cloudflare R2 proposed) through signed addresses.
- **Access.** Checked on every request and every socket message: owner, invited person, or link. A participant record says how each person got in.
- **Presence and heartbeats,** with a runner shown as offline when it misses them.
- **Notifications.** An Inbox, unread state, desktop notifications, and email for mentions, replies and review requests.
- **Email.** A provider that lets link tracking be turned off. Emails name who did something and never a session’s title, repositories or contents.
- **Limits to start with:** 1 MB for each file, and file versions thinned 30 days after archiving.
- **Deleting.** Stop sharing, delete the cloud copy, and delete an account with everything it owns.

**Done when** part A passes the nothing-is-sent test, and part B relays a session between two runners and three clients through a restart of the server with no event lost or duplicated.

## Workstream 11: Encryption, sharing and joining

What turns a private session into a shared one that Atelier cannot read. Package: crypto, with sharing features in runner, server and app. It depends on workstreams 8 and 10. It follows the milestones in the sharing outline, and the first is deliberately read-only.

**Keys (crypto, on libsodium)**

- A key pair for each person and each device, made on first sign-in, and a recovery code shown once.
- A key for each session, made on the owner’s computer. Event bodies are encrypted before upload; headers stay plain.
- A copy of the session key prepared for each invited person, which only their devices can open. Getting in never depends on the owner being online.
- A share link carries the key in the part of the address a browser never sends to a server.
- An invitation email to someone new carries a one-time key. Atelier sends it and does not keep it.
- A new browser or computer is approved from one already in use, or with the recovery code.
- The package is split in two, and rule 3 keeps the half that unlocks sessions out of the server.

**Milestones**

1. **Encrypt, upload and read.** Share with a link; a second signed-in person opens the session live in a browser. No writing yet. Getting in by link, by name and by email is tested with the owner’s computer off.
2. **Invitations and access.** Invite by email or GitHub username, the share panel, removing people, turning the link off, stop sharing.
3. **Talking.** Presence, messages between people, mentions, inviting by mentioning, notifications.
4. **Suggesting.** A suggestion is a message with a button only the owner can press. The owner can change it before sending it to Claude, and both names stay on it.
5. **The Summary and polish.** Update summary on the owner’s account, the catch-up for someone arriving, what happens while the owner’s computer is off, leaving and being removed.
6. **Your own agents.** A person mentions one of their agents with @, alone or in someone else’s session. It runs on their computer and their account, started so it cannot write, run commands or connect anywhere. It reads the session as text, plus files its owner chose. The answer is shared with everyone, or kept private if they choose, and is marked with the agent and its owner. Agents are made, edited and removed in Settings, under My agents, and an owner can turn other people’s agents off for a session. Mentioning someone else’s agent only tells its owner. Asking needs the desktop app.

**Safety checks**

- Secrets are redacted from events before upload.
- Other people’s words reach the owner’s agent only when the owner sends them, and such a turn is held to stricter permissions.
- Only the owner can answer a permission request or confirm a rollback. Others can propose a rollback.
- An outside review of the key design before release.

**After v1:** access by team or organization, and a team agent.

**Done when** a person invited by email, with the owner’s computer off, can open and read a session, and a search of the server’s database and logs finds no readable content from it.

## Workstream 12: Web app

The same interface in a browser, for people who are invited. App: web. It adds no new service: it is the app package with client-runtime’s second connection, to the hosted service. It depends on workstreams 8, 10 and 11.

- **Build.** A Vite build of the app package, served as static files, with the hosted connection in place of the loopback one.
- **Arriving.** The link page shows who invited the person before sign-in, then sign-in, then the session. Clear pages for a used, expired or turned-off link.
- **Keys in the browser.** Open the session’s key from a prepared copy, a link or an invitation email; approve this browser from another device or with the recovery code.
- **Reading.** The conversation, Worklog, Changes and Tests, all built from stored events and decrypted in the browser, whether or not the owner’s computer is on.
- **Taking part.** Messages, mentions, comments, suggestions and proposing a rollback. Answers from people’s agents can be read here; asking one needs the desktop app, and the browser says where to get it.
- **What is absent, not disabled:** the terminal, the owner’s controls, and anything that needs a computer. A guest’s session menu holds only what is theirs to do.
- **Session list** for sessions shared with the person, To review above it, and the Inbox.
- **From browser to app.** Open in the desktop app, and where to get it.
- **Phones.** Reading, commenting and approving. The rest needs a larger screen.

**Done when** a person with only a browser can accept an invitation, read a long session quickly, comment and suggest, and the browser build contains no code that reaches the loopback server.

## Workstream 13: Review between people

Review of a session inside Atelier, before the pull request. It follows the review outline’s milestones and touches runner, server and app. It depends on workstreams 9, 11 and 12, though its second step works for one person with no account and can start earlier.

1. **Manifests and diffs.** File contents uploaded at each checkpoint; the diff view with three scopes (session, one turn, since any checkpoint), computed in the client; links from each change to the turn that made it.
2. **Threads.** Comments on lines and steps, anchors that follow the code as it changes, Send to Claude for several threads at once, and the addressed state.
3. **Reviews.** Request review, private drafts, submitting with a verdict (Looks good, or Changes still wanted), suggested edits, replies, notifications, To review in the sidebar.
4. **Re-review.** What changed since I last looked, files marked as viewed, the grouped thread list.
5. **Approval and the pull request.** Approvals that go stale when the code changes, review state in the strip, and the review record in the pull request description. One approval covers a session, also across repositories. The exception is several pull requests in one repository, where each is approved on its own, and separate changes each get their own Summary.
6. **The checked Summary.** Each line of the Summary is checked against the session and the code. A line that is not true goes to the owner first.
7. **Claude’s first pass.** The owner’s agent reads the change before a person is asked, with read-only access, and its findings lead the Summary. It never blocks: Ask now is always available.

**After v1:** asking a team, what comes back from GitHub, handling a review automatically, reviewing with your own agent, and rules that require a person to look.

**Done when** a reviewer in a browser can review a session, the owner can send three threads to Claude at once, the reviewer sees only what changed since, and the pull request description carries who approved and at which commit.

## Workstream 14: Packaging, updates and release checks

What stands between working code and something people can install and trust. Packaging starts with workstream 7; the checks run before each release.

**Packaging**

- macOS: one build for Apple and Intel chips, signed and notarized.
- Linux: an AppImage and a .deb, tested on a desktop with a tray and one without.
- An update feed with a beta channel and a stable channel.
- Removing the app leaves `~/atelier` in place; Delete everything, in Privacy, removes it.

**Privacy and reporting**

- Usage reporting is off unless someone turns it on. Crash reports are offered the same way and never include session content.
- A page in Settings that lists exactly what leaves the computer.

**Checks before a release**

- **Recovery:** kill the app and the runner at each step of a turn, a checkpoint, a rollback, Run in my folder and an update. Nothing is lost and nothing is run twice.
- **Security:** the loopback server, the sandbox around `~/atelier`, MCP servers from a repository, the window’s bridge, and the key design. An outside review for the last one.
- **Speed:** time to first prompt for someone already signed in to Claude Code, opening a long session, and starting a session and saving a checkpoint with ten repositories.
- **Accessibility:** keyboard-only and screen reader passes on first run, a session, review and Settings.
- **Claude Code versions:** the replayed sessions and a few live prompts on the minimum version and the newest.

**Before a public launch, outside engineering**

- Prices for Render and R2, terms and a privacy policy.
- Help pages for first run, sharing and recovery codes.

**Done when** a signed build installs and updates on both platforms, every check above has a written result, and the launch blockers are closed or accepted.

## Milestones

Twelve milestones, each ending in something that can be shown. The first eight need no Atelier service except sign-in, and together they are a release for one person. Dates are left out until the size of the team is known.

| #   | Milestone              | You can show                                                                                       | Workstreams       |
| --- | ---------------------- | -------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | Foundations            | CI enforcing the rules; tokens and the first components in Storybook                               | 0, 2              |
| 2   | Claude Code answers    | The test script, a written answer to each question, recorded sessions                              | 1, 3              |
| 3   | Runner core            | A test client running a session in a plain folder, surviving a crash, with attacks refused         | 4, 6              |
| 4   | Design system complete | Every v1 component and the key screens in Storybook, on fixture data                               | 2                 |
| 5   | Session screen         | The desktop app from first run to a finished turn with rollback                                    | 7, 8              |
| 6   | Git                    | Projects, several repositories, My folder, checkpoints and rollback across repositories, commit    | 5, 8              |
| 7   | To merged              | Pull requests, merge detection, clean-up; MCP servers; terminal; bringing in Claude Code sessions  | 9, 6, 8           |
| 8   | Solo release           | Sign-in, staying in the tray, updates that can go back, signed builds. Private testing starts here | 10 part A, 7, 14  |
| 9   | Shared, read-only      | A second person reads an encrypted session live in a browser                                       | 10 part B, 11, 12 |
| 10  | Working together       | Invitations, messages, comments, suggestions, people’s own agents, the Summary                     | 11, 12            |
| 11  | Review                 | Review requests, drafts, re-review, approval, the checked Summary and first pass                   | 13                |
| 12  | V1                     | Release checks passed and launch blockers closed                                                   | 14                |

**What can run side by side**

- The design system (2) and the backend (10) do not wait for the runner. With more than one person, they start on day one.
- The app screens (8) start against replayed sessions, before the runner is finished.
- Milestone 8 is a natural point to put the app in front of a few engineers, which is the gate the product spec sets before the shared work: an engineer prefers it to the bare terminal for real work.

## Risks and open questions

The largest risk is that Claude Code, driven by another app, cannot do something the design assumes. Workstream 1 exists to find that out in the first weeks.

| Risk                                     | Why it matters                                                     | What limits it                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code’s interface changes          | Parts of it are undocumented, such as the sign-in fields           | Every field treated as optional; replayed sessions in CI; a scheduled run against each new release; a minimum and a tested range of versions |
| The sandbox cannot close off `~/atelier` | An agent could read other conversations or give itself permissions | Tested in workstream 1. The fallback is a sandbox in the runner, which is more work                                                          |
| Scope                                    | V1 holds a great deal for one release                              | Milestone 8 is a complete product for one person, so the shared half can slip without stranding it                                           |
| Putting a folder back                    | Run in my folder changes the user’s own files                      | Record before touching; kill tests before release                                                                                            |
| Lost keys                                | Atelier cannot recover an encrypted session                        | Recovery code at sign-up; approval from another device; the owner can invite again                                                           |
| A second database later                  | Hosted runners will need Postgres                                  | The storage interface and its shared tests exist from the start                                                                              |

**Questions that need an answer before the work reaches them**

- [ ] A test repository and a computer with Claude Code signed in, to start workstream 1.
- [ ] Team size, which sets how many tracks run at once and when dates can be given.
- [ ] Slack and Linear after v1: confirm.
- [x] Secret storage. Settled on 27 December 2026: Electron’s safe storage through the desktop app, no keychain library, and a plain warning on a Linux computer with no secret store.
- [ ] Pull requests without the GitHub command-line tool: is the browser hand-off enough, or should the runner read a token from git’s credential helper?
- [ ] Whether a guest may read a session from a link before signing in.
- [ ] Render and R2 prices, and the email provider.
- [x] Rolling back across branches. Settled on 27 December 2026: a rollback follows the change, not the session. It returns the pull requests that prompt changed and any built on them; separate changes stay unless the user ticks them.
