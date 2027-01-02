# Working in this repository

Atelier is a desktop and web workspace where people direct coding agents, alone or together. It is one pnpm repository of small TypeScript packages.

The plan for the first version, by workstream and milestone, is in [docs/implementation-plan.md](docs/implementation-plan.md). Read the workstream you are working on before you start. This is the main copy of the plan: when your work finishes part of it or changes a decision in it, update it in the same pull request. The repository is public, so keep private links and business matters out of it.

## Commands

- `pnpm check` runs everything CI runs. Run it before you say work is done.
- `pnpm fmt` formats with Oxfmt. `pnpm lint` lints with Oxlint, with type-aware rules, and warnings fail.
- `pnpm new:package` creates a package or app with Turborepo's generator, from `turbo/generators/templates/package`. Pass answers to skip the questions: `pnpm new:package --args packages <name>`.
- Tests are Vitest files named `*.test.ts`, beside the code they test.
- `pnpm --filter @atelier/agent-claude abilities` tries what an agent can do, with the probes every agent shares. `pnpm --filter @atelier/agent-claude probe` asks about Claude Code alone. Both spend tokens, so neither is part of `pnpm check`. `pnpm abilities:table` rebuilds `packages/agent-testing/ABILITIES.md`.
- `pnpm --filter @atelier/runner-program live` runs a real session through the runner and kills it in the middle of a turn. It spends tokens too.
- `pnpm --filter @atelier/protocol history` records a new kind of saved event, or a new field in one. It refuses a change that older saved events would not survive. `packages/protocol/README.md` has the rules.
- `pnpm storybook` opens the design system. `pnpm test:stories` runs every story as a test in Chromium, in light and in dark, with an accessibility check. It needs `playwright install chromium` once, and CI runs it in its own job.

## Conventions

- Packages are named `@atelier/<name>` and are used from source: `exports` points at `src/index.ts`, and there is no build step for a package. Only apps are built.
- Relative imports end in `.ts`. TypeScript is strict, and syntax that cannot be erased (enums, parameter properties, namespaces) is not allowed, so Node can run the files directly.
- Dependency versions live in the `catalog` in `pnpm-workspace.yaml`. A package refers to them with `"catalog:"`.
- A package is created when its first code is written, not before.
- Data that crosses a boundary (a socket, a file, another process) is checked with a Zod schema from `@atelier/protocol`.

## The interface

- Components live in `packages/ui`, each in its own folder with its styles and its stories. `packages/ui/README.md` has the rules.
- Styles are CSS Modules on the custom properties in `packages/ui/src/styles/tokens.css`. There is no Tailwind. A component's rules sit in `@layer components`.
- A component that shadcn/ui has keeps shadcn's parts and props, with its Tailwind classes rewritten as a CSS Module. Behaviour (focus, menus, dialogs, tooltips) comes from Base UI. A variant is a class chosen with `cva`.
- Every state a component can be in has a story, and every story passes the accessibility check in both themes.

## The six package rules

1. `protocol` depends on no other Atelier package.
2. `runner` depends only on `protocol` and `agent-core`. The desktop app chooses the store, the agents and the rest, and hands them to it.
3. `server` never depends on `runner`, an agent package, or the part of crypto that unlocks sessions. This backs the promise that Atelier cannot read a shared session.
4. Only `agent-claude` mentions Claude Code's own commands, files or messages.
5. `app` reaches the computer only through `client-runtime`, which is how the same code runs in a browser.
6. Nothing outside `ui` restyles a shared component or uses a colour, size or corner that is not a design token. A new look becomes a variant in `ui`.

Rules 1, 2, 3 and 5 are import restrictions in `.oxlintrc.json`, checked by `pnpm lint`: one `overrides` entry per package, using `no-restricted-imports`. A new package that needs a rule gets an entry there. The first half of rule 4 is there too: only `agent-claude` may import the Agent SDK. An override replaces the rule above it, so each entry repeats that restriction. The rest of rule 4, and rule 6, need their own lint rules.

## Words

- The agent is Claude. The installed program is Claude Code. Use "Claude Code" only for the program: its version, settings, installer and sign-in.
- Archive, never Close, for putting a session away. Summary, never Brief, for what a reviewer reads first.
