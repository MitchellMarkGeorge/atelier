import { tmpdir } from "node:os";

import type { Account } from "@atelier/agent-core";

import type { CodexAdapterOptions } from "./adapter.ts";
import { connect } from "./connection.ts";
import type { Connection } from "./connection.ts";
import { agentEnvironment } from "./environment.ts";
import { AccountRead } from "./wire.ts";

/** How the app names itself to Codex when it only asks a question. */
const CLIENT = { name: "atelier", title: "Atelier", version: "0.0.0" };

/**
 * Asks Codex something that needs no thread and no model, so it costs
 * nothing. It starts a program of its own and ends it again.
 */
export async function asking<T>(
  options: CodexAdapterOptions,
  question: (connection: Connection) => Promise<T>,
): Promise<T> {
  const connection = connect(
    {
      program: options.program.path,
      environment: agentEnvironment(process.env, options.environment),
      folder: tmpdir(),
    },
    {
      notification: () => undefined,
      request: (id, method) => connection.refuse(id, `Atelier does not answer ${method}.`),
      ended: () => undefined,
    },
  );
  try {
    await connection.request("initialize", { clientInfo: CLIENT });
    connection.notify("initialized", {});
    return await question(connection);
  } finally {
    await connection.close();
  }
}

/** Who Codex would work for if a session started now. */
export function readAccount(options: CodexAdapterOptions): Promise<Account> {
  return asking(options, async (connection) => {
    const { account } = AccountRead.parse(
      await connection.request("account/read", { refreshToken: false }),
    );
    if (account === undefined) return { signedIn: false };
    return {
      signedIn: true,
      method: account.type,
      payer: account.type === "apiKey" ? "key" : "sign-in",
      ...(account.email === undefined ? {} : { email: account.email }),
      ...(account.workspaceName === undefined ? {} : { organization: account.workspaceName }),
      ...(account.planType === undefined ? {} : { plan: account.planType }),
    };
  });
}
