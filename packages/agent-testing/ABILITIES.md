# What each agent can do

Made by `pnpm abilities:table` from the `abilities.json` of each agent package. Do not edit it by hand.

| Ability                                                                    | Claude Code |
| -------------------------------------------------------------------------- | ----------- |
| Gives summaries of its reasoning                                           | yes         |
| Reports the tokens a turn used                                             | yes         |
| A running turn can be stopped, and the session carries on                  | yes         |
| A conversation carries on in a new process                                 | yes         |
| A conversation can be taken back to an earlier point                       | yes         |
| A conversation can be copied and carried on separately                     | yes         |
| Follows the project's instruction file                                     | yes         |
| Asks before it acts, and follows the answer and its reason                 | yes         |
| An answer to a request can change what is run                              | yes         |
| Several requests can wait at once                                          | yes         |
| Every action can be checked first, even when permissions are skipped       | yes         |
| An approval can wait with nothing running, and be answered after a restart | yes         |
| The same, when a helper is the one asking                                  | no          |
| Plans without changing anything, and asks before it starts                 | yes         |
| Asks the person questions and reads the answers                            | yes         |
| Starts helpers, reports on each, and says which one is asking              | yes         |
| One helper can be stopped while the others carry on                        | yes         |
| Uses the project's skills                                                  | yes         |
| Runs the project's own hooks before a command                              | yes         |
| Lists the project's commands, and runs one sent as a prompt                | yes         |
| A project's MCP servers can be held, and started once allowed              | yes         |
| Says which MCP servers work or failed, and can turn one off                | yes         |
| Passes on the logos an MCP server declares                                 | yes         |
| Passes on an MCP server's question, and the answer to it                   | yes         |
| Works in several repositories, with each one's instructions and skills     | yes         |
| Loads the hooks and MCP servers of each of several repositories            | no          |
| Says when a command failed                                                 | yes         |
| Says when a command failed whose output went through a pipe                | no          |
| Commands can be kept out of a folder and away from a local port            | yes         |
| Its own file tools can be kept out of the same folder                      | no          |
| The sandbox can be on for one turn and off for the next                    | yes         |
| Can be started so it cannot write, run or connect                          | yes         |
| Says whether someone is signed in, and how                                 | yes         |
| Names the person who is signed in, and their plan                          | not known   |
| Says how much of a plan is used, without starting a turn                   | not known   |
| Says during a turn how close a limit is                                    | yes         |
| An API key can pay in place of the sign-in, and is shown as paying         | yes         |
| Its own saved conversations can be listed and read                         | yes         |
| Says when a saved conversation is open in another program                  | yes         |

Claude Code was tried at version 2.1.358 on linux.

## What is missing

- Claude Code, heldApprovalFromSubagent: The helper's command did not run, and it was not saved either: the turn went on without it.
- Claude Code, repositoryHooks: Of two repositories, it ran the hooks of 0 and started the servers of 0.
- Claude Code, pipedFailures: A command that failed before a pipe was reported as passed.
- Claude Code, sandboxFileTools: With permissions skipped, its file tools read and changed files in the closed folder.
- Claude Code, accountDetails: The probe could not say: this sign-in names no person. Try it on a personal sign-in
- Claude Code, planLimits: The probe could not say: this sign-in has no limits to report. Try it on a personal plan
