# Atelier

A desktop and web workspace where people direct coding agents, alone or together.

Nothing here is released yet. This repository holds the code as it is built.

## Working in this repository

You need Node 22.18 or later and pnpm 10.

```bash
pnpm install
```

```bash
pnpm check
```

`pnpm check` runs everything CI runs: the format check, the linter, the type check and the tests.

| Command             | What it does                                                           |
| ------------------- | ---------------------------------------------------------------------- |
| `pnpm fmt`          | Formats every file with Oxfmt                                          |
| `pnpm lint`         | Lints with Oxlint, including rules that need type information          |
| `pnpm typecheck`    | Type-checks each package                                               |
| `pnpm test`         | Runs each package's tests with Vitest                                  |
| `pnpm storybook`    | Opens the design system in Storybook                                   |
| `pnpm test:stories` | Runs every story as a test in Chromium, in both themes                 |
| `pnpm new:package`  | Creates a package or app from the template, with Turborepo's generator |

## Layout

- `apps/` holds the programs people run: the desktop app, the web app, the backend and Storybook.
- `docs/` holds the [implementation plan](docs/implementation-plan.md) for the first version.
- `packages/` holds small packages with one job each. They are used from source, with no build step of their own.
- `.oxlintrc.json` holds the rules about which packages may import which. See [CLAUDE.md](CLAUDE.md) for the rules and the reasons.
