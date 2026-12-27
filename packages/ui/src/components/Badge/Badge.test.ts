import { expect, it } from "vitest";
import { formatCount } from "./Badge.tsx";

it("caps a count at 99+", () => {
  expect(formatCount(3)).toBe("3");
  expect(formatCount(99)).toBe("99");
  expect(formatCount(100)).toBe("99+");
});
