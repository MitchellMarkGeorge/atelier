import { useSyncExternalStore } from "react";

export type ThemeType = "light" | "dark";

const QUERY = "(prefers-color-scheme: dark)";

function read(): ThemeType {
  const pinned = document.documentElement.dataset["theme"];
  if (pinned === "light" || pinned === "dark") return pinned;
  return window.matchMedia(QUERY).matches ? "dark" : "light";
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

/**
 * The theme in force: the one pinned with `data-theme` on `<html>`, else the system's. For the
 * few things that cannot follow the stylesheet by themselves, such as a view that draws inside
 * a shadow root.
 */
export function useThemeType(): ThemeType {
  return useSyncExternalStore(subscribe, read, () => "light");
}
