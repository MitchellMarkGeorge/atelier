export type ServerSource = "address" | "command" | "settings";
/** What was pasted: an address, a block of settings, or else a command. */
export function detectSource(text: string): ServerSource | undefined {
  const value = text.trim();
  if (value === "") return undefined;
  if (/^https?:\/\/\S+$/i.test(value)) return "address";
  if (value.startsWith("{") || value.startsWith("[")) return "settings";
  return "command";
}
