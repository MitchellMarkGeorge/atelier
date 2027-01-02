/**
 * The Agent SDK warns that a permission callback is never called when
 * permissions are skipped. The tests pass one on purpose: a hook that answers
 * "ask" does reach it, which is one of the things being tested.
 */
export function quietKnownWarning(): void {
  process.removeAllListeners("warning");
  process.on("warning", (warning) => {
    if ("code" in warning && warning.code === "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED") return;
    process.stderr.write(`${warning.name}: ${warning.message}\n`);
  });
}
