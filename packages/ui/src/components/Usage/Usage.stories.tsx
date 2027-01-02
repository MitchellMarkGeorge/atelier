import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { formatTokens } from "../../lib/time.ts";
import { EmptyState } from "../EmptyState/index.ts";
import { Icon } from "../Icon/index.ts";
import { Repository } from "../Icon/icons.ts";
import { SettingsGroup, SettingsPage, SettingsRow } from "../SettingsLayout/index.ts";
import { UsageChart, UsageFigures, UsageLimit, type UsageDay } from "./Usage.tsx";

const amounts = [
  190, 340, 280, 560, 60, 20, 430, 650, 520, 370, 240, 30, 20, 590, 800, 460, 690, 280, 20, 90, 500,
  740, 1300, 860, 410, 60, 130, 690, 900, 500,
];
const days: UsageDay[] = amounts.map((value, index) => {
  const date = new Date(Date.UTC(2026, 10, 25 + index));
  return {
    day: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
    value: value * 1000,
  };
});
const money = (value: number) => `$${value < 10 && value % 1 !== 0 ? value.toFixed(2) : value}`;

const meta = {
  title: "Settings/Usage",
  component: UsageChart,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 680 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "What has been used, and of what. On a plan, the limits as the agent reports them, and never a price as if it were the bill. On a key, what it has cost, marked as an estimate. Bars are in ink, since there is one series and colour would say nothing.",
      },
    },
  },
  args: { label: "Tokens each day", days, format: formatTokens, unit: "tokens" },
} satisfies Meta<typeof UsageChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Pointing at a day, or moving to it with the arrow keys, says what it was. */
export const ByDay: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const chart = canvas.getByRole("slider", { name: /Tokens each day/ });
    chart.focus();
    await userEvent.keyboard("{Home}{ArrowRight}");
    await expect(chart).toHaveAttribute("aria-valuetext", "26 Nov, 340k tokens");
    await userEvent.keyboard("{End}{ArrowRight}");
    await expect(chart).toHaveAttribute("aria-valuetext", "24 Dec, 500k tokens");
    // the same numbers, for a screen reader
    await expect(canvas.getAllByRole("row")).toHaveLength(31);
    await userEvent.hover(canvasElement.querySelectorAll("[class*=slot]")[22]!);
    await expect(chart).toHaveAttribute("aria-valuetext", "17 Dec, 1.3M tokens");
  },
};

/** Days with nothing have no bar. */
export const FewDays: Story = {
  args: { days: days.slice(0, 7).map((day, index) => (index > 3 ? { ...day, value: 0 } : day)) },
};

/** Limits: well within, near, and reached. */
export const Limits: Story = {
  render: () => (
    <SettingsGroup heading="Plan limits, as Claude Code reports them">
      <UsageLimit label="5-hour limit" resets="Resets today at 14:00" used={0.38} />
      <UsageLimit label="Weekly limit" resets="Resets on Monday at 9:00" used={0.84} />
      <UsageLimit label="Weekly limit, largest model" resets="Resets on Monday at 9:00" used={1} />
    </SettingsGroup>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("meter", { name: "5-hour limit" }),
    ).toHaveAttribute("aria-valuetext", "38% used");
  },
};

const page = (children: ReactNode, description: string) => (
  <div style={{ display: "flex", flexDirection: "column", height: 760 }}>
    <SettingsPage title="Usage" description={description}>
      {children}
    </SettingsPage>
  </div>
);
const row = (label: string, about: string, tokens: string, cost?: string) => (
  <SettingsRow
    key={label}
    button
    mark={<Icon icon={Repository} />}
    label={label}
    description={about}
  >
    <span style={{ color: "var(--muted-foreground)", font: "var(--type-caption)" }}>{tokens}</span>
    {cost !== undefined && <span style={{ font: "var(--type-control)" }}>{cost}</span>}
  </SettingsRow>
);
const wide = { layout: "fullscreen" as const };

/** The page on a plan. */
export const OnAPlan: Story = {
  parameters: wide,
  render: (args) =>
    page(
      <>
        <SettingsGroup heading="Plan limits, as Claude Code reports them">
          <UsageLimit label="5-hour limit" resets="Resets today at 14:00" used={0.38} />
          <UsageLimit label="Weekly limit" resets="Resets on Monday at 9:00" used={0.61} />
        </SettingsGroup>
        <SettingsGroup heading="Last 30 days">
          <UsageFigures
            figures={[
              { label: "Tokens", value: "12.6M", about: "71% read from the cache" },
              { label: "Sessions", value: "14", about: "in 3 projects" },
              {
                label: "At API prices, about",
                value: "$40.80",
                about: "an estimate, not what you pay",
              },
            ]}
          />
          <UsageChart {...args} />
        </SettingsGroup>
        <SettingsGroup heading="By project">
          {row("acme/storefront", "11 sessions", "9.9M tokens")}
          {row("acme/design-tokens", "2 sessions", "2.1M tokens")}
          {row("notes", "1 session", "0.6M tokens")}
        </SettingsGroup>
      </>,
      "What Atelier has used of your Claude Max plan. Use in the terminal counts towards the same limits.",
    ),
};

/** The page on a key: prices, as estimates, with the tokens beside them. */
export const OnAKey: Story = {
  parameters: wide,
  render: () =>
    page(
      <>
        <SettingsGroup heading="Last 30 days">
          <UsageFigures
            figures={[
              { label: "Spent, about", value: "$40.80", about: "on the key ending in 4Qx7" },
              { label: "Tokens", value: "12.6M", about: "71% read from the cache" },
            ]}
          />
          <UsageChart
            label="Spent each day, about"
            format={money}
            days={days.map((day) => ({
              day: day.day,
              value: Math.round((day.value / 1_300_000) * 410) / 100,
              detail: `${formatTokens(day.value)} tokens`,
            }))}
          />
        </SettingsGroup>
        <SettingsGroup heading="By project">
          {row("acme/storefront", "11 sessions", "9.9M tokens", "$31.82")}
          {row("acme/design-tokens", "2 sessions", "2.1M tokens", "$6.94")}
        </SettingsGroup>
      </>,
      "What your API key has spent through Atelier. An estimate from Anthropic’s published prices: their bill is the real one.",
    ),
};

/** Nothing has been used yet. */
export const NothingYet: Story = {
  parameters: wide,
  render: () =>
    page(
      <EmptyState illustration="usage" title="Nothing used yet">
        What your sessions use shows here, by day and by project.
      </EmptyState>,
      "What Atelier has used of your Claude Max plan.",
    ),
};
