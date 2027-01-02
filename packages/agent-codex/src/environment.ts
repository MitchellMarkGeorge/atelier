/** Variables an app passes to the agent's process: where things are, and how to reach the network. */
const KEPT = new Set([
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "LANG",
  "LC_ALL",
  "TERM",
  "TMPDIR",
  "HTTPS_PROXY",
  "HTTP_PROXY",
  "NO_PROXY",
  "https_proxy",
  "http_proxy",
  "no_proxy",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
  // Where Codex keeps its settings, its sign-in and its saved conversations, when it is not `~/.codex`.
  "CODEX_HOME",
]);

/**
 * The environment Codex is started with. Sign-in is read from Codex's own
 * folder, never from a variable here, so a key in the app's environment does
 * not quietly pay for a turn.
 */
export function agentEnvironment(
  source: NodeJS.ProcessEnv = process.env,
  extra: Record<string, string> = {},
): Record<string, string> {
  const environment: Record<string, string> = {};
  for (const [name, value] of Object.entries(source)) {
    if (value !== undefined && KEPT.has(name)) environment[name] = value;
  }
  return { ...environment, ...extra };
}
