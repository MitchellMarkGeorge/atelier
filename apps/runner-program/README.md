# runner-program

The runner as a program of its own. It chooses SQLite and Claude Code, and hands them to the runner. The desktop app will start it.

`launchRunner` starts it and gives back its port and secret. They come through a pipe that only the two programs have, and are never in an argument, the environment or a file. The runner stops when the other end of the pipe closes, also when the app is killed.

`src/rules.ts` has the rules an agent is started under. Claude Code's sandbox keeps its commands out of Atelier's folder and off the runner's port. On Linux it needs `bubblewrap` and `socat`. Without them no session starts, and the session says why.

## Trying it

- `pnpm --filter @atelier/runner-program test` starts and kills real runners. A stand-in plays recorded Claude Code sessions, so it costs nothing.
- `pnpm --filter @atelier/runner-program live` does it with your own Claude Code, in temporary folders. It sends three short prompts to a small model.
