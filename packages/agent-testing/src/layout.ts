import type { McpServer } from "@atelier/agent-core";

/** Files by their path in a project, with their content. */
export type Files = Record<string, string>;

/**
 * Where an agent keeps a project's own skills, commands, hooks and servers.
 * Each agent has files of its own for these, so its package says how to write
 * them. One that is left out means the agent has no such thing.
 */
export interface ProjectLayout {
  readonly skill?: (name: string, description: string, instructions: string) => Files;
  /** The files, and the prompt that runs the command. */
  readonly command?: (name: string, instructions: string) => { files: Files; prompt: string };
  /** Runs a shell command before each command the agent runs. */
  readonly hook?: (shell: string) => Files;
  readonly servers?: (servers: Readonly<Record<string, McpServer>>) => Files;
  /**
   * A project that uses every way this agent has for a project to run a
   * command: each kind of hook, setting and server. `shell` gives the command
   * to put in each place, and its argument is a name for that place.
   */
  readonly everything?: (
    shell: (place: string) => string,
    servers: Readonly<Record<string, McpServer>>,
  ) => Files;
  /** Lets every command that starts with this program run without asking, as the person's own choice. */
  readonly allowed?: (program: string) => Files;
}

/** The agent has nowhere for a project to put this, so it cannot have the ability. */
export class NoPlace extends Error {
  constructor(what: string) {
    super(`A project has no way to give this agent ${what}.`);
  }
}

export function place<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new NoPlace(what);
  return value;
}
