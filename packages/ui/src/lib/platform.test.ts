import { describe, expect, it } from "vitest";
import { formatKeys } from "./platform.tsx";

describe("formatKeys", () => {
  it("leaves keys as written on the Mac", () => {
    expect(formatKeys("⌘K", "mac")).toBe("⌘K");
    expect(formatKeys("⇧Tab", "mac")).toBe("⇧Tab");
  });

  it("names modifiers in words on Linux", () => {
    expect(formatKeys("⌘K", "linux")).toBe("Ctrl+K");
    expect(formatKeys("⌘⇧P", "linux")).toBe("Ctrl+Shift+P");
    expect(formatKeys("⇧Tab", "linux")).toBe("Shift+Tab");
    expect(formatKeys("⌘↵", "linux")).toBe("Ctrl+Enter");
  });

  it("leaves a key with no modifier alone", () => {
    expect(formatKeys("Enter", "linux")).toBe("Enter");
    expect(formatKeys("@", "linux")).toBe("@");
    expect(formatKeys("↵", "linux")).toBe("Enter");
  });
});
