import { expect, test } from "vitest";
import { toDocument, toText } from "./text.ts";

const roundTrip = (text: string, mentions: readonly string[] = []) =>
  toText(toDocument(text, mentions));

test("plain lines come back as they went in", () => {
  for (const text of ["", "Add tests", "Add tests\nfor both places.", "one\n\nthree", "\n"]) {
    expect(roundTrip(text)).toBe(text);
  }
});

test("asterisks and underscores are not read as Markdown", () => {
  const text = "Run src/*.ts and keep snake_case and 2 * 3 * 4 as **they are**.";
  expect(toDocument(text).content).toEqual([
    { type: "paragraph", content: [{ type: "text", text }] },
  ]);
});

test("text between backticks is code", () => {
  expect(toDocument("Rename `cart` to `basket`.").content).toEqual([
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Rename " },
        { type: "text", text: "cart", marks: [{ type: "code" }] },
        { type: "text", text: " to " },
        { type: "text", text: "basket", marks: [{ type: "code" }] },
        { type: "text", text: "." },
      ],
    },
  ]);
  expect(roundTrip("Rename `cart` to `basket`.")).toBe("Rename `cart` to `basket`.");
});

test("a fenced block is a code block, with its language", () => {
  const text = "Fix this:\n```ts\nconst a = 1;\n\nconst b = 2;\n```\nThanks";
  expect(toDocument(text).content).toEqual([
    { type: "paragraph", content: [{ type: "text", text: "Fix this:" }] },
    {
      type: "codeBlock",
      attrs: { language: "ts" },
      content: [{ type: "text", text: "const a = 1;\n\nconst b = 2;" }],
    },
    { type: "paragraph", content: [{ type: "text", text: "Thanks" }] },
  ]);
  expect(roundTrip(text)).toBe(text);
  expect(roundTrip("```\n\n```")).toBe("```\n\n```");
});

test("a fence that never closes stays as typed", () => {
  expect(roundTrip("```ts\nconst a = 1;")).toBe("```ts\nconst a = 1;");
  expect(toDocument("```ts\nconst a = 1;").content?.[0]?.type).toBe("paragraph");
});

test("a known name after @ is a chip, and the longest name wins", () => {
  const document = toDocument("@Maya Chen and @Maya, ask @nobody", ["Maya", "Maya Chen"]);
  expect(document.content?.[0]?.content).toEqual([
    { type: "mention", attrs: { label: "Maya Chen" } },
    { type: "text", text: " and " },
    { type: "mention", attrs: { label: "Maya" } },
    { type: "text", text: ", ask @nobody" },
  ]);
  expect(toText(document)).toBe("@Maya Chen and @Maya, ask @nobody");
});

test("a name is not matched inside a longer word or inside code", () => {
  expect(toDocument("@Mayan `@Maya`", ["Maya"]).content?.[0]?.content).toEqual([
    { type: "text", text: "@Mayan " },
    { type: "text", text: "@Maya", marks: [{ type: "code" }] },
  ]);
});

test("a path with dots and slashes can be a chip", () => {
  expect(roundTrip("See @src/cart/MiniCart.tsx.", ["src/cart/MiniCart.tsx"])).toBe(
    "See @src/cart/MiniCart.tsx.",
  );
});
