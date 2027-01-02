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
]);

/**
 * The environment Claude Code is started with. A program that is itself run by
 * Claude Code inherits that session's own variables, which would change how the
 * one it starts behaves, so everything that is not plainly needed is left out.
 * Sign-in is read from Claude Code's own configuration folder, not from here.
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

/**
 * Claude Code refuses to skip permissions for the root user unless it is told
 * it is inside a container. Test machines in the cloud run as root; a person's
 * computer does not, and there this adds nothing.
 */
export const ROOT: Record<string, string> = process.getuid?.() === 0 ? { IS_SANDBOX: "1" } : {};
