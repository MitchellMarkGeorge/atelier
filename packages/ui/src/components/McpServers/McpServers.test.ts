import { expect, test } from "vitest";
import { detectSource } from "./source.ts";

test("an address, a block of settings, or else a command", () => {
  expect(detectSource("")).toBeUndefined();
  expect(detectSource("   ")).toBeUndefined();
  expect(detectSource(" https://mcp.linear.example/sse ")).toBe("address");
  expect(detectSource('{ "mcpServers": {} }')).toBe("settings");
  expect(detectSource("npx -y orders-mcp")).toBe("command");
  // an address with more after it is not an address: it is run, so it is shown as a command
  expect(detectSource("https://example.com && rm -rf ~")).toBe("command");
});
