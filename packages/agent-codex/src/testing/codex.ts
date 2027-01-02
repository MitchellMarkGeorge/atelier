import { fileURLToPath } from "node:url";

import type { AgentAdapter } from "@atelier/agent-core";

import { codexAdapter } from "../adapter.ts";
import { findProgram } from "../program.ts";
import type { Program } from "../program.ts";
import { standIn } from "./stand-in.ts";
import type { Brain, StandIn } from "./stand-in.ts";

/**
 * The Codex these tests run: the pinned copy among this package's development
 * dependencies, never the one a person has installed. Undefined where it is
 * not there to run.
 */
export const program: Program | undefined = await findProgram(
  fileURLToPath(new URL("../../node_modules/.bin/codex", import.meta.url)),
);

/** The adapter on the real Codex, with `brain` standing in for the model. */
export async function withStandIn(
  brain: Brain,
): Promise<{ adapter: AgentAdapter; model: StandIn }> {
  if (program === undefined) throw new Error("Codex is not installed for the tests.");
  const model = await standIn(brain);
  return { adapter: codexAdapter({ program, environment: model.environment }), model };
}
