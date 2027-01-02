import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { Ended, RequestFailed, connect } from "./connection.ts";

let folder = "";

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

/** A program that stands in for Codex, written as a shell script. */
async function program(script: string): Promise<string> {
  folder = await mkdtemp(join(tmpdir(), "atelier-codex-connection-"));
  const path = join(folder, "codex");
  await writeFile(path, `#!/bin/sh\n${script}\n`);
  await chmod(path, 0o755);
  return path;
}

const quiet = { notification: () => undefined, request: () => undefined, ended: () => undefined };
const environment = { PATH: process.env["PATH"] ?? "" };

describe("the connection to Codex", () => {
  it("matches an answer to its request, and skips a line that is not a message", async () => {
    const path = await program(
      `read line; echo 'a command wrote this'; echo '{"id":1,"result":{"ok":true}}'; read line`,
    );
    const connection = connect({ program: path, environment }, quiet);
    await expect(connection.request("initialize")).resolves.toEqual({ ok: true });
    await connection.close();
  });

  it("turns a refusal into an error that names the method", async () => {
    const path = await program(
      `read line; echo '{"id":1,"error":{"code":-32600,"message":"no"}}'; read line`,
    );
    const connection = connect({ program: path, environment }, quiet);
    await expect(connection.request("thread/start")).rejects.toThrow(RequestFailed);
    await connection.close();
  });

  it("hands over Codex's own requests and notifications", async () => {
    const path = await program(
      `echo '{"method":"turn/started","params":{"threadId":"t"}}'; echo '{"id":7,"method":"item/tool/call","params":{}}'; read line`,
    );
    const seen: string[] = [];
    const connection = connect(
      { program: path, environment },
      {
        notification: (method) => seen.push(method),
        request: (id, method) => seen.push(`${method} ${id}`),
        ended: () => undefined,
      },
    );
    await expect.poll(() => seen).toEqual(["turn/started", "item/tool/call 7"]);
    await connection.close();
  });

  it("fails what is waiting when the program ends, and says so once", async () => {
    const path = await program("read line; echo 'it broke' >&2; exit 3");
    const ended: string[] = [];
    const connection = connect(
      { program: path, environment },
      { ...quiet, ended: (detail) => ended.push(detail) },
    );
    await expect(connection.request("initialize")).rejects.toThrow(Ended);
    await expect.poll(() => ended).toEqual(["It ended with 3. it broke"]);
    await expect(connection.request("thread/start")).rejects.toThrow(Ended);
  });
});
