/** A queue that can be read as an async stream, for sending prompts one at a time. */
export function channel<T>(): { push(value: T): void; end(): void; stream: AsyncIterable<T> } {
  const waiting: T[] = [];
  let wake: (() => void) | undefined;
  let ended = false;
  return {
    push(value) {
      waiting.push(value);
      wake?.();
    },
    end() {
      ended = true;
      wake?.();
    },
    stream: {
      async *[Symbol.asyncIterator]() {
        while (true) {
          const next = waiting.shift();
          if (next !== undefined) {
            yield next;
          } else if (ended) {
            return;
          } else {
            await new Promise<void>((resolve) => {
              wake = resolve;
            });
            wake = undefined;
          }
        }
      },
    },
  };
}
