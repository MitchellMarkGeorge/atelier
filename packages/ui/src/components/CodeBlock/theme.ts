import { DEFAULT_THEMES, getResolvedOrResolveTheme, registerCustomTheme } from "@pierre/diffs";

/**
 * The syntax themes, one for light and one for dark: the ones `@pierre/diffs` ships, so code
 * looks the same in a message, a file and a diff. Each colour is moved away from its surface,
 * keeping its hue, until it reads at code size.
 */
export const CODE_THEMES = { light: "atelier-light", dark: "atelier-dark" } as const;

const MIN_CONTRAST = 4.5;
// The surface in each theme that code is hardest to read on: a changed word on a changed line
// of a diff. Each is that surface's luminance, moved toward the ink for margin.
const HARDEST_SURFACE = { light: 0.69, dark: 0.04 } as const;

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.039_28 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(channels: readonly number[], surface: number): number {
  const [red = 0, green = 0, blue = 0] = channels.map(channelLuminance);
  const ink = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return (Math.max(ink, surface) + 0.05) / (Math.min(ink, surface) + 0.05);
}

/**
 * Moves a `#rrggbb` colour in small steps until it reads on code in that theme: darker in
 * light, lighter in dark. Anything else is passed through.
 */
export function readableOnCode(color: string, theme: "light" | "dark"): string {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!hex) return color;
  let channels = [hex[1], hex[2], hex[3]].map((part) => Number.parseInt(part ?? "0", 16));
  const step = (channel: number) =>
    theme === "light" ? Math.floor(channel * 0.96) : Math.ceil(channel + (255 - channel) * 0.04);
  while (contrast(channels, HARDEST_SURFACE[theme]) < MIN_CONTRAST) channels = channels.map(step);
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function register(theme: "light" | "dark", from: string) {
  registerCustomTheme(CODE_THEMES[theme], async () => {
    const base = await getResolvedOrResolveTheme(from);
    if (!base.textmate) throw new Error(`${from} has no TextMate colours`);
    return {
      ...base.textmate,
      name: CODE_THEMES[theme],
      settings: base.textmate.settings.map((rule) =>
        rule.settings.foreground === undefined
          ? rule
          : {
              ...rule,
              settings: {
                ...rule.settings,
                foreground: readableOnCode(rule.settings.foreground, theme),
              },
            },
      ),
    };
  });
}

register("light", DEFAULT_THEMES.light);
register("dark", DEFAULT_THEMES.dark);
