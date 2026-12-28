import "@atelier/ui/styles.css";
import "./preview.css";
import { useEffect } from "react";
import type { Decorator, Preview } from "@storybook/react-vite";
import { PlatformProvider, TooltipProvider, type Platform } from "@atelier/ui";

type Theme = "light" | "dark";

// The story tests run once for each theme (vitest.config.ts sets this); in the browser the
// toolbar chooses.
const initialTheme: Theme = import.meta.env.STORYBOOK_THEME === "dark" ? "dark" : "light";

// Pins the theme with data-theme on <html>, as the app does when someone picks one.
const withTheme: Decorator = (Story, context) => {
  const theme: Theme = context.globals.theme === "dark" ? "dark" : "light";
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return <Story />;
};

// Reduced motion as the system setting would give it: data-motion on <html>.
const withMotion: Decorator = (Story, context) => {
  const reduced = context.globals.motion === "reduce";
  useEffect(() => {
    if (reduced) document.documentElement.dataset.motion = "reduce";
    else delete document.documentElement.dataset.motion;
  }, [reduced]);
  return <Story />;
};

// What the app's root provides: the platform, and one delay shared by every tooltip.
const withApp: Decorator = (Story, context) => {
  const platform: Platform = context.globals.platform === "linux" ? "linux" : "mac";
  return (
    <PlatformProvider platform={platform}>
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    </PlatformProvider>
  );
};

// Window widths either side of the layout's breakpoints (1280px and 900px), and the 320px
// the accessibility floor names.
const width = (name: string, pixels: number) => ({
  name,
  styles: { width: `${pixels}px`, height: "800px" },
  type: "desktop" as const,
});

/**
 * What a story closed at its end is still fading out, with its focus guards on the page. The
 * accessibility check runs after this, so it waits until that is gone, for a second at most.
 */
async function nothingClosing() {
  const deadline = performance.now() + 1000;
  while (document.querySelector("[data-ending-style]") && performance.now() < deadline) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

const preview: Preview = {
  decorators: [withApp, withMotion, withTheme],
  afterEach: nothingClosing,
  globalTypes: {
    theme: {
      description: "Colour theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" },
        ],
        dynamicTitle: true,
      },
    },
    platform: {
      description: "Platform: how keys are named, and where the window buttons go",
      toolbar: {
        title: "Platform",
        icon: "browser",
        items: [
          { value: "mac", title: "Mac" },
          { value: "linux", title: "Linux" },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      description: "Motion: full, or reduced as the system setting would",
      toolbar: {
        title: "Motion",
        icon: "transfer",
        items: [
          { value: "full", title: "Full motion" },
          { value: "reduce", title: "Reduced motion" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: initialTheme, platform: "mac", motion: "full" },
  parameters: {
    layout: "padded",
    controls: { expanded: true },
    // the page is the theme's `background`, so Storybook's own backgrounds stay off
    backgrounds: { disable: true },
    viewport: {
      options: {
        wide: width("1440: sidebar and both panes", 1440),
        panes: width("1100: sidebar hidden", 1100),
        narrow: width("800: panel over the thread", 800),
        smallest: width("320: one column", 320),
      },
    },
    // axe runs on every story, to WCAG 2.2 AA, and a violation fails the story's test
    a11y: {
      test: "error",
      options: {
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
      },
    },
  },
};

export default preview;
