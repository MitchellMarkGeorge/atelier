import { describe, expect, it } from "vitest";
import { splitOpenFence } from "./streaming.ts";

describe("splitOpenFence", () => {
  it("leaves finished Markdown whole", () => {
    const source = "One line:\n\n```ts\nconst a = 1;\n```\n\nDone.";
    expect(splitOpenFence(source)).toEqual({ markdown: source, pending: "" });
  });
  it("holds back a fence that has not closed", () => {
    expect(splitOpenFence("The fix:\n\n```ts\nif (!items.length)")).toEqual({
      markdown: "The fix:\n\n",
      pending: "```ts\nif (!items.length)",
    });
  });
  it("does not close a fence with a shorter or different one", () => {
    expect(splitOpenFence("````md\n```\ninside\n~~~").pending).toBe("````md\n```\ninside\n~~~");
  });
  it("holds back only the last, open fence", () => {
    expect(splitOpenFence("```\na\n```\ntext\n~~~py\nprint(").pending).toBe("~~~py\nprint(");
  });
});
