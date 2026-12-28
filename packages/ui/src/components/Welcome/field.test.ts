import { expect, test } from "vitest";
import { diamondWidth } from "./field.ts";

const at = (x: number, y: number, seconds = 0, pointer?: { x: number; y: number }) =>
  diamondWidth(x, y, 1200, 720, seconds, pointer);

test("the middle is empty, whatever the time and wherever the pointer is", () => {
  for (const seconds of [0, 5, 60]) {
    expect(at(600, 360, seconds, { x: 600, y: 360 })).toBe(0);
    expect(at(480, 300, seconds)).toBe(0);
    expect(at(760, 420, seconds)).toBe(0);
  }
});

test("a diamond is never wider than 12px, and never less than nothing", () => {
  for (let x = 0; x <= 1200; x += 60) {
    for (let y = 0; y <= 720; y += 60) {
      const width = at(x, y, x + y, { x, y });
      expect(width).toBeGreaterThanOrEqual(0);
      expect(width).toBeLessThanOrEqual(12);
    }
  }
});

test("diamonds grow by the pointer", () => {
  expect(at(60, 60, 0, { x: 60, y: 60 })).toBeGreaterThan(at(60, 60));
  expect(at(60, 60, 0, { x: 900, y: 600 })).toBe(at(60, 60));
});
