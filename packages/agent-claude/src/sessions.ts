import { readdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/** The name Claude Code gives a project's own folder: its path, with dashes for everything else. */
export function projectName(folder: string): string {
  return folder.replaceAll(/[^A-Za-z0-9]/g, "-");
}

/** Removes the sessions Claude Code saved for a test's temporary folder and those inside it. */
export async function forgetSessions(root: string): Promise<void> {
  const projects = join(process.env["CLAUDE_CONFIG_DIR"] ?? join(homedir(), ".claude"), "projects");
  const prefix = projectName(root);
  for (const entry of await readdir(projects).catch(() => [])) {
    if (entry.startsWith(prefix)) await rm(join(projects, entry), { recursive: true, force: true });
  }
}
