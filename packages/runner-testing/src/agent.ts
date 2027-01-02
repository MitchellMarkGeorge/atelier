import { ABILITIES } from "@atelier/agent-core";
import type {
  Ability,
  AgentAdapter,
  AgentSession,
  Capabilities,
  Decision,
  StartOptions,
} from "@atelier/agent-core";
import type { AgentEvent } from "@atelier/protocol";

/** One program of the scripted agent, with everything it was told. */
export interface Program {
  readonly options: StartOptions;
  readonly prompts: string[];
  /** Every answer it got, by the id it asked with. `undefined` declines a server's question. */
  readonly answers: Map<string, Decision | Readonly<Record<string, string>> | undefined>;
  interrupts: number;
  stopped: boolean;
  readonly helpersStopped: string[];
  /** Each change of how much it may do. */
  readonly permissions: string[];
  /** Makes it refuse the next change. */
  refusePermissions?: boolean;
  /** Reports something, as a real adapter would. */
  emit(...events: AgentEvent[]): void;
  /** Reports the start of a turn, as an agent does for each prompt. */
  begin(): void;
  end(outcome?: "completed" | "failed" | "interrupted"): void;
  /** Dies in the middle of a turn. */
  die(): void;
}

export interface ScriptedAgent {
  readonly adapter: AgentAdapter;
  readonly programs: readonly Program[];
  /** The newest program. Throws when none was started. */
  readonly program: Program;
  /** Makes the next start fail with this message. */
  failStart?: string | undefined;
  /** Called with each prompt, for an agent that answers by itself. */
  onPrompt?: ((program: Program, text: string) => void) | undefined;
}

/** True for an object made from the list of abilities, as the one below is. */
function isComplete(found: Readonly<Record<string, boolean>>): found is Capabilities {
  return Object.keys(ABILITIES).every((ability) => ability in found);
}

/** Everything but `without`. Made from the list, so a new ability needs no change here. */
function everything(without: readonly Ability[]): Capabilities {
  const found = Object.fromEntries(
    Object.keys(ABILITIES).map((ability) => [
      ability,
      !without.some((missing) => missing === ability),
    ]),
  );
  if (!isComplete(found)) throw new Error("An ability is missing.");
  return found;
}

/**
 * An agent that does only what a test tells it to. It has no model and no
 * process, and it keeps everything the runner says to it.
 */
export function scriptedAgent(id = "scripted", without: readonly Ability[] = []): ScriptedAgent {
  const programs: Program[] = [];
  const agent: ScriptedAgent = {
    programs,
    get program() {
      const newest = programs.at(-1);
      if (newest === undefined) throw new Error("The agent was not started.");
      return newest;
    },
    adapter: {
      info: () => ({ id, program: "Scripted", version: "1.0.0", instructionFile: "SCRIPT.md" }),
      capabilities: () => everything(without),
      account: () => Promise.resolve({ signedIn: false }),
      saved: () => Promise.resolve([]),
      readSaved: () => Promise.resolve([]),
      start: async (options) => {
        await Promise.resolve();
        const { failStart } = agent;
        if (failStart !== undefined) {
          agent.failStart = undefined;
          throw new Error(failStart);
        }
        const { program, session } = start(options, programs.length + 1, (text) => {
          agent.onPrompt?.(program, text);
        });
        programs.push(program);
        return session;
      },
    },
  };
  return agent;
}

function start(
  options: StartOptions,
  number: number,
  prompted: (text: string) => void,
): { program: Program; session: AgentSession } {
  const listeners: Array<(event: AgentEvent) => void> = [];
  const conversation = options.resume ?? `conversation-${number}`;
  const program: Program = {
    options,
    prompts: [],
    answers: new Map(),
    interrupts: 0,
    stopped: false,
    helpersStopped: [],
    permissions: [],
    emit: (...events) => {
      for (const event of events) for (const listener of listeners) listener(event);
    },
    begin: () => {
      program.emit({
        type: "session.started",
        agentSessionId: conversation,
        folder: options.folder,
        model: "scripted-1",
      });
    },
    end: (outcome = "completed") => {
      program.emit({ type: "turn.ended", outcome });
    },
    die: () => {
      program.emit({ type: "turn.ended", outcome: "failed", died: true, reason: "It died." });
    },
  };
  const session: AgentSession = {
    prompt: (text) => {
      program.prompts.push(text);
      prompted(text);
    },
    onEvent: (listener) => void listeners.push(listener),
    decide: (requestId, decision) => void program.answers.set(requestId, decision),
    answer: (requestId, answers) => void program.answers.set(requestId, answers),
    answerServer: (requestId, answers) => void program.answers.set(requestId, answers),
    commands: () => Promise.resolve([]),
    servers: () => Promise.resolve([]),
    addServer: () => Promise.resolve(),
    setServer: () => Promise.resolve(),
    interrupt: () => {
      program.interrupts += 1;
      return Promise.resolve();
    },
    setPermissions: (permissions) => {
      if (program.refusePermissions === true) return Promise.reject(new Error("No."));
      program.permissions.push(permissions);
      return Promise.resolve();
    },
    stopSubagent: (subagentId) => {
      program.helpersStopped.push(subagentId);
      return Promise.resolve();
    },
    stop: () => {
      program.stopped = true;
      return Promise.resolve();
    },
  };
  return { program, session };
}
