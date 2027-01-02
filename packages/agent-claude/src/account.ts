import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { promisify } from "node:util";

import { query } from "@anthropic-ai/claude-agent-sdk";
import type { Query, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { Account } from "@atelier/agent-core";
import { z } from "zod";

import type { ClaudeAdapterOptions } from "./adapter.ts";
import { channel } from "./channel.ts";
import { agentEnvironment } from "./environment.ts";

const run = promisify(execFile);

/** Claude Code's own setting for a key. It wins over a sign-in. */
export const KEY_VARIABLE = "ANTHROPIC_API_KEY";

/** What `claude auth status` prints. None of it is documented, so every field may be missing. */
const Status = z.looseObject({
  loggedIn: z.boolean().optional(),
  authMethod: z.string().optional(),
  apiKeySource: z.string().optional(),
});

/** The account part of the initialize reply. */
const Details = z.looseObject({
  email: z.string().optional(),
  organization: z.string().optional(),
  subscriptionType: z.string().optional(),
});

/** Asks a running Claude Code something that needs no prompt, so it costs nothing. */
async function ask<T>(
  options: ClaudeAdapterOptions,
  environment: Record<string, string>,
  question: (live: Query) => Promise<T>,
): Promise<T> {
  const prompts = channel<SDKUserMessage>();
  const live = query({
    prompt: prompts.stream,
    options: {
      cwd: tmpdir(),
      pathToClaudeCodeExecutable: options.program.path,
      env: agentEnvironment(process.env, environment),
      settingSources: [],
      strictMcpConfig: true,
      persistSession: false,
    },
  });
  try {
    return await question(live);
  } finally {
    prompts.end();
    live.close();
  }
}

export async function readAccount(
  options: ClaudeAdapterOptions,
  apiKey: string | undefined,
): Promise<Account> {
  const environment = {
    ...options.environment,
    ...(apiKey === undefined ? {} : { [KEY_VARIABLE]: apiKey }),
  };
  // It exits with an error when nobody is signed in, and still prints the answer.
  const printed = await run(options.program.path, ["auth", "status"], {
    env: agentEnvironment(process.env, environment),
  }).catch((error: unknown) => error);
  const { stdout } = z.looseObject({ stdout: z.string() }).parse(printed);
  const status = Status.parse(JSON.parse(stdout));
  const signedIn = status.loggedIn === true;
  const byKey = status.apiKeySource !== undefined;
  const details = signedIn
    ? Details.parse(await ask(options, environment, (live) => live.accountInfo()))
    : {};
  return {
    signedIn,
    ...(status.authMethod === undefined ? {} : { method: status.authMethod }),
    ...(signedIn ? { payer: byKey ? ("key" as const) : ("sign-in" as const) } : {}),
    ...(details.email === undefined ? {} : { email: details.email }),
    ...(details.organization === undefined ? {} : { organization: details.organization }),
    ...(details.subscriptionType === undefined ? {} : { plan: details.subscriptionType }),
  };
}
