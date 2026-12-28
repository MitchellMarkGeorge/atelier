import { describe, expect, it } from "vitest";
import { parseAnsi, stripAnsi } from "./ansi.ts";

const ESC = "\u001B";

describe("parseAnsi", () => {
  it("leaves plain output as one run", () => {
    expect(parseAnsi("Tests  3 passed (3)")).toEqual([{ text: "Tests  3 passed (3)" }]);
  });
  it("keeps bold and drops colour", () => {
    expect(parseAnsi(`${ESC}[1m${ESC}[32m PASS ${ESC}[0m src/cart`)).toEqual([
      { text: " PASS ", bold: true },
      { text: " src/cart" },
    ]);
  });
  it("draws dim and grey text quietly", () => {
    expect(parseAnsi(`${ESC}[2m12ms${ESC}[22m ${ESC}[90m(2)${ESC}[39m done`)).toEqual([
      { text: "12ms", dim: true },
      { text: " " },
      { text: "(2)", dim: true },
      { text: " done" },
    ]);
  });
  it("skips the value of an extended colour", () => {
    expect(parseAnsi(`${ESC}[38;5;1mred${ESC}[0m ${ESC}[38;2;1;2;3mrgb`)).toEqual([
      { text: "red rgb" },
    ]);
  });
  it("drops cursor movement and window titles", () => {
    expect(parseAnsi(`${ESC}[2K${ESC}[1Gdone${ESC}]0;title\u0007.`)).toEqual([{ text: "done." }]);
  });
});

describe("stripAnsi", () => {
  it("removes every escape code", () => {
    expect(stripAnsi(`${ESC}[1m${ESC}[31mfatal${ESC}[0m: denied`)).toBe("fatal: denied");
  });
});
