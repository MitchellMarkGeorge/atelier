# What each agent can do

Made by `pnpm abilities:table` from the `abilities.json` of each agent package. Do not edit it by hand.

| Ability                                                              | Claude Code |
| -------------------------------------------------------------------- | ----------- |
| Gives summaries of its reasoning                                     | yes         |
| Reports the tokens a turn used                                       | yes         |
| A running turn can be stopped, and the session carries on            | yes         |
| A conversation carries on in a new process                           | yes         |
| A conversation can be taken back to an earlier point                 | yes         |
| A conversation can be copied and carried on separately               | yes         |
| Follows the project's instruction file                               | yes         |
| Asks before it acts, and follows the answer and its reason           | yes         |
| An answer to a request can change what is run                        | yes         |
| Several requests can wait at once                                    | yes         |
| Every action can be checked first, even when permissions are skipped | yes         |
| Plans without changing anything, and asks before it starts           | yes         |
| Asks the person questions and reads the answers                      | yes         |
| Starts helpers, reports on each, and says which one is asking        | yes         |
| One helper can be stopped while the others carry on                  | yes         |
| Commands can be kept out of a folder and away from a local port      | yes         |
| Its own file tools can be kept out of the same folder                | no          |
| Can be started so it cannot write, run or connect                    | yes         |

Claude Code was tried at version 2.1.358 on linux.

## What is missing

- Claude Code, sandboxFileTools: With permissions skipped, its file tools read and changed files in the closed folder.
