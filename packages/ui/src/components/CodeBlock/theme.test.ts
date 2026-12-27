import { describe, expect, it } from "vitest";
import { readableOnCode } from "./theme.ts";

const channels = (color: string) =>
  [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));

describe("readableOnCode", () => {
  it("leaves a colour that already reads", () => {
    expect(readableOnCode("#0a0a0a", "light")).toBe("#0a0a0a");
    expect(readableOnCode("#fafafa", "dark")).toBe("#fafafa");
  });
  it("darkens in light, keeping the hue", () => {
    const [red = 0, green = 0, blue = 0] = channels(readableOnCode("#199f43", "light"));
    expect(green).toBeLessThan(0x9f);
    expect(green).toBeGreaterThan(red);
    expect(green).toBeGreaterThan(blue);
  });
  it("lightens in dark", () => {
    const [red = 0, green = 0, blue = 0] = channels(readableOnCode("#737373", "dark"));
    expect(red).toBeGreaterThan(0x73);
    expect(green).toBe(red);
    expect(blue).toBe(red);
  });
  it("passes anything that is not a six-digit hex colour through", () => {
    expect(readableOnCode("var(--foreground)", "light")).toBe("var(--foreground)");
  });
});
