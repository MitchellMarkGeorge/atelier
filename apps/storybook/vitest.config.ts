import { fileURLToPath } from "node:url";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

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
  // Vite finds every dependency of the stories before the first test, not in the middle of
  // the run, where finding a new one reloads the page and fails whatever was running.
  optimizeDeps: { entries: ["../../packages/ui/src/**/*.stories.tsx"] },
  test: { projects: [theme("light"), theme("dark")] },
});
