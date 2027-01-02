import { memory, memoryStore } from "./memory.ts";
import { storeTests } from "./suite.ts";

storeTests("memoryStore", () => {
  const held = memory();
  return Promise.resolve({
    open: () => Promise.resolve(memoryStore(held)),
    remove: () => Promise.resolve(),
  });
});
