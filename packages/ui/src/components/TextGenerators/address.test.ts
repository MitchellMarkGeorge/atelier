import { describe, expect, it } from "vitest";
import { hostOf, isThisComputer } from "./address.ts";

describe("isThisComputer", () => {
  it.each([
    "http://localhost:11434/v1",
    " http://localhost ",
    "http://127.0.0.1:8080",
    "http://127.1.2.3",
    "http://[::1]:11434",
    "http://models.localhost",
    // the browser's own reading of a short address
    "http://127.1",
  ])("is true for %s", (address) => {
    expect(isThisComputer(address)).toBe(true);
  });

  it.each([
    "https://openrouter.ai/api/v1",
    "http://localhost.evil.example",
    "http://127.0.0.1.evil.example",
    "http://localhost@evil.example",
    "http://192.168.1.4:11434",
    "localhost:11434",
    "",
  ])("is false for %s", (address) => {
    expect(isThisComputer(address)).toBe(false);
  });
});

describe("hostOf", () => {
  it("gives the site, with its port", () => {
    expect(hostOf("http://llm.acme.example:8443/v1")).toBe("llm.acme.example:8443");
  });
  it("gives nothing for what is not an address", () => {
    expect(hostOf("llm")).toBeUndefined();
    expect(hostOf("localhost:11434")).toBeUndefined();
  });
});
