import { expect, test } from "vitest";
import { toDocument, toText } from "./markdown.ts";

const roundTrip = (text: string, mentions: readonly string[] = []) =>
  toText(toDocument(text, mentions));
const shape = (text: string, mentions: readonly string[] = []) =>
  toDocument(text, mentions).toJSON().content as unknown;

test("lines come back as they went in", () => {
  for (const text of ["", "Add tests", "Add tests\nfor both places.", "one\n\nthree"]) {
    expect(roundTrip(text)).toBe(text);
  }
});

test("nothing is escaped, and only what the composer holds is read as Markdown", () => {
  for (const text of [
    "Run src/*.ts and keep snake_case and 2 * 3 * 4 as **they are**.",
    "a < b && c > d <div> &amp; \\n",
    "# not a heading",
    "> not a quote",
    "key:\n    indented: true\n  two: spaces  \nend",
  ]) {
    expect(roundTrip(text)).toBe(text);
  }
});

test("text between backticks is code", () => {
  expect(shape("Rename `cart` to `basket`.")).toEqual([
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
  expect(roundTrip("`a * b` and `<T>`")).toBe("`a * b` and `<T>`");
});

test("a fenced block is a code block, with its language and its lines untouched", () => {
  const text = "Fix this:\n\n```ts\nconst a = 1 * 2;\n\n  const b = `x`;\n```\n\nThanks";
  expect(toDocument(text).toJSON().content[1]).toEqual({
    type: "codeBlock",
    attrs: { language: "ts" },
    content: [{ type: "text", text: "const a = 1 * 2;\n\n  const b = `x`;" }],
  });
  expect(roundTrip(text)).toBe(text);
  // blocks are set apart by a blank line when written
  expect(roundTrip("Fix this:\n```\ncode\n```\nThanks")).toBe(
    "Fix this:\n\n```\ncode\n```\n\nThanks",
  );
});

test("lists are lists, numbered from where they start, and nest", () => {
  for (const text of [
    "- one\n- two",
    "Do this:\n\n- one\n- two\n\nThen stop.",
    "3. three\n4. four",
    "- one\n  - inner\n  - other\n- two",
    "1. one\n   - inner\n2. two",
  ]) {
    expect(roundTrip(text)).toBe(text);
  }
  expect(toDocument("3. three\n4. four").toJSON().content[0].attrs.start).toBe(3);
  expect(roundTrip("* one\n* two")).toBe("- one\n- two");
});

test("a link keeps its text and address, and a bare address stays bare", () => {
  expect(shape("See [the docs](https://example.com/a_b) first.")).toEqual([
    {
      type: "paragraph",
      content: [
        { type: "text", text: "See " },
        {
          type: "text",
          text: "the docs",
          marks: [
            { type: "link", attrs: expect.objectContaining({ href: "https://example.com/a_b" }) },
          ],
        },
        { type: "text", text: " first." },
      ],
    },
  ]);
  for (const text of [
    "See [the docs](https://example.com/a_b) first.",
    "Open https://example.com/a_b?c=1&d=2 and example.com",
  ]) {
    expect(roundTrip(text)).toBe(text);
  }
});

test("a known name after @ is a chip, and the longest name wins", () => {
  expect(shape("@Maya Chen and @Maya, ask @nobody", ["Maya", "Maya Chen"])).toEqual([
    {
      type: "paragraph",
      content: [
        { type: "mention", attrs: { label: "Maya Chen" } },
        { type: "text", text: " and " },
        { type: "mention", attrs: { label: "Maya" } },
        { type: "text", text: ", ask @nobody" },
      ],
    },
  ]);
  expect(roundTrip("@Maya Chen and @Maya, ask @nobody", ["Maya", "Maya Chen"])).toBe(
    "@Maya Chen and @Maya, ask @nobody",
  );
});

test("a name is not matched inside a longer word, an address or code", () => {
  expect(shape("@Mayan a@Maya `@Maya`", ["Maya"])).toEqual([
    {
      type: "paragraph",
      content: [
        { type: "text", text: "@Mayan a@Maya " },
        { type: "text", text: "@Maya", marks: [{ type: "code" }] },
      ],
    },
  ]);
});

test("a path with dots and slashes can be a chip", () => {
  expect(roundTrip("See @src/cart/MiniCart.tsx.", ["src/cart/MiniCart.tsx"])).toBe(
    "See @src/cart/MiniCart.tsx.",
  );
});
