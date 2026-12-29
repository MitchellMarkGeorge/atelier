/**
 * Whether an address is on this computer, so that nothing sent to it leaves. Anything that
 * cannot be read is taken to be elsewhere.
 */
export function isThisComputer(address: string): boolean {
  let host: string;
  try {
    host = new URL(address.trim()).hostname;
  } catch {
    return false;
  }
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "[::1]" ||
    /^127\.\d+\.\d+\.\d+$/.test(host)
  );
}

/** The site an address goes to, for a sentence about it: "llm.acme.example". */
export function hostOf(address: string): string | undefined {
  try {
    const { host } = new URL(address.trim());
    return host === "" ? undefined : host;
  } catch {
    return undefined;
  }
}
