import { fileURLToPath } from "node:url";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const stories = fileURLToPath(new URL("../../packages/ui/src/**/*.stories.tsx", import.meta.url));
const configDir = fileURLToPath(new URL(".storybook", import.meta.url));

// CI installs the Chromium that matches Playwright. Set this to use one already on the machine.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

// Every story is a test: it renders, its play function runs, and axe checks it. Each theme is
// its own project, so every story is checked in light and in dark.
const theme = (name: "light" | "dark") => ({
  extends: true as const,
  plugins: [storybookTest({ configDir })],
  define: { "import.meta.env.STORYBOOK_THEME": JSON.stringify(name) },
  test: {
    name,
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright(executablePath ? { launchOptions: { executablePath } } : {}),
      instances: [{ browser: "chromium" as const }],
    },
  },
});

export default defineConfig({
  // Vite finds every dependency of the stories before the first test, on every run, not in
  // the middle of one, where finding a new dependency reloads the page and fails whatever was
  // running. Without `force` it trusts its cache and skips the search.
  optimizeDeps: { entries: [stories], force: true },
  test: { projects: [theme("light"), theme("dark")] },
});
