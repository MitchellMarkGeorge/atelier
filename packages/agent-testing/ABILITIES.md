# What each agent can do

Made by `pnpm abilities:table` from the `abilities` folder of each agent package. Do not edit it by hand.

| Ability                                                                         | Claude Code, macOS | Claude Code, Linux |
| ------------------------------------------------------------------------------- | ------------------ | ------------------ |
| Gives summaries of its reasoning                                                | yes                | yes                |
| Reports the tokens a turn used                                                  | yes                | yes                |
| A running turn can be stopped, and the session carries on                       | yes                | yes                |
| A conversation carries on in a new process                                      | yes                | yes                |
| A conversation can be taken back to an earlier point                            | yes                | yes                |
| A conversation can be copied and carried on separately                          | yes                | yes                |
| Follows the project's instruction file                                          | yes                | yes                |
| Asks before it acts, and follows the answer and its reason                      | yes                | yes                |
| An answer to a request can change what is run                                   | yes                | yes                |
| Several requests can wait at once                                               | yes                | yes                |
| Every action can be checked first, even when permissions are skipped            | yes                | yes                |
| An approval can wait with nothing running, and be answered after a restart      | yes                | yes                |
| The same, when a helper is the one asking                                       | no                 | no                 |
| Asks before its file tools change a named file or folder, always                | not known          | yes                |
| Plans without changing anything, and asks before it starts                      | yes                | yes                |
| Asks the person questions and reads the answers                                 | yes                | yes                |
| Starts helpers, reports on each, and says which one is asking                   | yes                | yes                |
| One helper can be stopped while the others carry on                             | yes                | yes                |
| Uses the project's skills                                                       | yes                | yes                |
| Runs the project's own hooks before a command                                   | yes                | yes                |
| Lists the project's commands, and runs one sent as a prompt                     | yes                | yes                |
| Runs nothing a project brings until it is trusted, and follows its instructions | not known          | yes                |
| Lists what a project would run, before it starts                                | not known          | yes                |
| A project's MCP servers can be held, and started once allowed                   | yes                | yes                |
| Says which MCP servers work or failed, and can turn one off                     | yes                | yes                |
| Passes on the logos an MCP server declares                                      | yes                | yes                |
| Passes on an MCP server's question, and the answer to it                        | yes                | yes                |
| Works in several repositories, with each one's instructions and skills          | yes                | yes                |
| Loads the hooks and MCP servers of each of several repositories                 | no                 | no                 |
| Says when a command failed                                                      | yes                | yes                |
| Says when a command failed whose output went through a pipe                     | no                 | no                 |
| Commands can be kept out of a folder and away from a local port                 | yes                | yes                |
| Its own file tools can be kept out of the same folder                           | no                 | no                 |
| The sandbox can be on for one turn and off for the next                         | yes                | yes                |
| Can be started so it cannot write, run or connect                               | yes                | yes                |
| Says whether someone is signed in, and how                                      | yes                | yes                |
| Names the person who is signed in, and their plan                               | yes                | not known          |
| Says how much of a plan is used, without starting a turn                        | yes                | not known          |
| Says during a turn how close a limit is                                         | yes                | yes                |
| An API key can pay in place of the sign-in, and is shown as paying              | yes                | yes                |
| Its own saved conversations can be listed and read                              | yes                | yes                |
| Says when a saved conversation is open in another program                       | yes                | yes                |

- Claude Code, macOS: tried at version 2.1.358.
- Claude Code, Linux: tried at version 2.1.358.

## What is missing

- Claude Code, macOS; Claude Code, Linux. heldApprovalFromSubagent: The helper's command did not run, and it was not saved either: the turn went on without it.
- Claude Code, macOS; Claude Code, Linux. repositoryHooks: Of two repositories, it ran the hooks of 0 and started the servers of 0.
- Claude Code, macOS; Claude Code, Linux. pipedFailures: A command that failed before a pipe was reported as passed.
- Claude Code, macOS; Claude Code, Linux. sandboxFileTools: With permissions skipped, its file tools read and changed files in the closed folder.
- Claude Code, Linux. accountDetails: The probe could not say: this sign-in names no person. Try it on a personal sign-in
- Claude Code, Linux. planLimits: The probe could not say: this sign-in has no limits to report. Try it on a personal plan
