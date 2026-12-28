# @atelier/agent-claude

The only package that knows Claude Code. It drives the person's own installed `claude` through Anthropic's Agent SDK, which is pinned to one version in the catalog. The copies of Claude Code that the SDK ships are never downloaded.

## What is here

- `src/normalise.ts` turns Claude Code's messages into the agent events in `@atelier/protocol`. A message it does not know gives no events.
- `src/program.ts` finds `claude` and checks its version against the oldest one Atelier drives.
- `src/environment.ts` builds the environment Claude Code is started with.
- `src/recording.ts` and `src/scrub.ts` keep a session as a file and clean it first.
- `recordings/` holds sessions recorded from the real program. Tests replay them, so they spend no tokens.
- `src/adapter.ts` drives Claude Code through the interface in `@atelier/agent-core`. It is the first version: it has what the shared probes need.
- `abilities.json` is what those probes saw Claude Code do. A test fails if the adapter declares anything else.
- `src/probe/` is the two scripts below.
- `RESULTS.md` is what the script found: one row for each question, with the version it was asked of.

## What Claude Code can do

The questions that apply to any agent are in `@atelier/agent-testing`, one for each ability. This runs them on the installed Claude Code, in about half a minute:

```bash
pnpm --filter @atelier/agent-claude abilities
pnpm --filter @atelier/agent-claude abilities resume fork
```

With `--save` it rewrites `abilities.json`; run `pnpm abilities:table` after it. With `--record` it keeps the sessions under `recordings/`. It spends tokens.

## Questions about Claude Code alone

The second script asks about parts no other agent has: its hooks, deferred approvals, settings, MCP lists, sign-in, plan limits and saved sessions.

The script asks the installed Claude Code the questions Atelier's design rests on, and prints an answer to each: `yes`, `no`, `partly`, `needs-owner` (it needs the owner's own computer), or `unanswered` (the test itself could not run).

```bash
pnpm --filter @atelier/agent-claude probe --list
pnpm --filter @atelier/agent-claude probe driving
pnpm --filter @atelier/agent-claude probe driving.hook.defer --json out.json
```

Every test sends real prompts, so it spends tokens. Prompts are tiny and use a small model unless `--model` says otherwise. Each test works in a new temporary folder and never in this repository.

`--record` keeps each session under `recordings/`. Before a session is written it is cleaned: the pieces a block of text is streamed in are joined into one, so nothing is hidden by being split; ids are replaced with stand-ins, the home and temporary folders are renamed, addresses, tokens and the machine's name are removed, and lists of what is installed on the machine keep only what a test made. `src/recordings.test.ts` fails if a recording still holds an id, an address or a home folder. Read a new recording before committing it all the same.

The script never signs in or out and never changes Claude Code's settings. When it finishes it removes its temporary folder and the sessions Claude Code saved for the folders inside it; `--keep` leaves them.

## On your own computer

Some questions cannot be answered on a cloud machine: what a personal sign-in reports about the plan and its limits, the macOS sandbox, sessions saved by older versions, and a session open in a terminal. To answer them:

1. Sign in to Claude Code as you normally do, with your Pro or Max plan. Check `claude --version` is 2.1.349 or later.
2. Open `claude` in a terminal in any folder and leave it open. This is the session the last test looks for.
3. In this repository, run:

   ```bash
   pnpm install
   pnpm --filter @atelier/agent-claude probe owner --json owner-results.json
   ```

4. Run `pnpm --filter @atelier/agent-claude abilities` too. On a Mac this says whether the sandbox answers differ from Linux.

5. Send back `packages/agent-claude/owner-results.json` and what both commands printed.

It takes about two minutes and sends about fifteen one-line prompts on a small model. On Linux the sandbox tests need `bubblewrap` and `socat` installed; on macOS they need nothing.

The file holds answers and the names of fields, not their values: no email, no organization and no session text. Ids and your home folder are replaced before it is written. The plan's name (`subscriptionType`) and the sign-in method are kept, because they are the answer. Read the file before you send it.
