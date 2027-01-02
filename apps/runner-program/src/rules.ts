import { sep } from "node:path";

import type { Layout, RunnerOptions, StartRules } from "@atelier/runner";

/**
 * What an agent may not do to Atelier itself: its commands cannot read or
 * change Atelier's folder, except the session's own part of it, and cannot
 * reach the runner's port. An agent that cannot promise this is not started
 * any other way: it says so, and the person decides what to do about it.
 *
 * Two more rules are not decided, and would be added here: what a project may
 * run before its owner has agreed (`holdServers`), and which files the agent's
 * own file tools must ask about (`guard`).
 */
export function startRules(layout: Layout): NonNullable<RunnerOptions["rules"]> {
  return (session, agent): StartRules => {
    if (!agent.capabilities().sandboxCommands) return {};
    // Only a session's own copy is inside. A folder around Atelier's would open all of it again.
    const inside = session.folder.startsWith(layout.sessions + sep);
    return { closed: { folder: layout.root, except: inside ? [session.folder] : [] } };
  };
}
