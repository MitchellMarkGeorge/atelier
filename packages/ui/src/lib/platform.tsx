import { createContext, useContext, type ReactNode } from "react";

/**
 * The platform the window runs on, as far as the interface cares: how keys are named, and
 * where the window buttons go. A browser tab is whichever of the two its computer is.
 */
export type Platform = "mac" | "linux";

const PlatformContext = createContext<Platform>("mac");

/** Sets the platform for everything under it. The app does this once, at its root. */
export function PlatformProvider({
  platform,
  children,
}: {
  platform: Platform;
  children: ReactNode;
}) {
  return <PlatformContext value={platform}>{children}</PlatformContext>;
}

export function usePlatform(): Platform {
  return useContext(PlatformContext);
}

// the Mac's modifier glyphs, in the order other keyboards write them
const MODIFIERS: [glyph: string, name: string][] = [
  ["⌘", "Ctrl"],
  ["⌃", "Ctrl"],
  ["⌥", "Alt"],
  ["⇧", "Shift"],
];
// keys whose glyph only the Mac uses
const KEY_NAMES: Record<string, string> = { "↵": "Enter", "⌫": "Backspace", "⌦": "Delete" };

/**
 * Keys written as on the Mac ("⌘K", "⌘⇧P", "⇧Tab"), named for `platform`: on Linux they are
 * words joined with "+" ("Ctrl+K", "Ctrl+Shift+P", "Shift+Tab"). A key with no modifier
 * ("Enter", "@", "/") reads the same everywhere.
 */
export function formatKeys(keys: string, platform: Platform): string {
  if (platform === "mac") return keys;
  const names = MODIFIERS.filter(([glyph]) => keys.includes(glyph)).map(([, name]) => name);
  if (names.length === 0) return KEY_NAMES[keys] ?? keys;
  let key = keys;
  for (const [glyph] of MODIFIERS) key = key.replaceAll(glyph, "");
  const parts = [...new Set(names)];
  if (key !== "") parts.push(KEY_NAMES[key] ?? key);
  return parts.join("+");
}

/** `formatKeys` for this subtree's platform. */
export function useFormatKeys(): (keys: string) => string {
  const platform = usePlatform();
  return (keys) => formatKeys(keys, platform);
}
