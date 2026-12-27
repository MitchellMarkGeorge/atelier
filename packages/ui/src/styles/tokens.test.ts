import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

/** The declarations of the first block that follows `marker`. */
function block(marker: string): Map<string, string> {
  const start = css.indexOf("{", css.indexOf(marker) + marker.length);
  const body = css.slice(start + 1, css.indexOf("}", start));
  return new Map(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1] ?? "", match[2] ?? ""]),
  );
}

describe("tokens.css", () => {
  it("writes the dark theme the same for the system setting and for data-theme", () => {
    const system = block(':root:not([data-theme="light"])');
    const pinned = block(':root[data-theme="dark"]');
    expect(system.size).toBeGreaterThan(0);
    expect([...system]).toEqual([...pinned]);
  });

  it("gives every dark colour a light value", () => {
    const light = block(":root");
    for (const name of block(':root[data-theme="dark"]').keys()) {
      expect(light.has(name), name).toBe(true);
    }
  });

  it("refers only to properties it declares", () => {
    const declared = new Set([...css.matchAll(/(--[\w-]+):/g)].map((match) => match[1]));
    for (const [, name] of css.matchAll(/var\((--[\w-]+)\)/g)) {
      expect(declared.has(name), name).toBe(true);
    }
  });
});
