import { useLayoutEffect, useState, type RefObject } from "react";

/** `arriving` has just been shown, and `leaving` has just been hidden and is on its way out. */
export type PresencePhase = "arriving" | "leaving";

/**
 * Keeps something on the page while it leaves. Draw it while `present`, and put `phase` on it as
 * an attribute for its styles. A phase ends when the element's own transitions do, so with
 * reduced motion it ends at once. What is shown when the page opens does not arrive, and a
 * change made while `still` has no phase.
 */
export function usePresence(shown: boolean, element: RefObject<Element | null>, still = false) {
  const [last, setLast] = useState<{ shown: boolean; phase?: PresencePhase }>({ shown });
  let now = last;
  if (last.shown !== shown) {
    now = still ? { shown } : { shown, phase: shown ? "arriving" : "leaving" };
    setLast(now);
  }
  const { phase } = now;
  useLayoutEffect(() => {
    if (phase === undefined) return undefined;
    let current = true;
    // something new on the page has no transitions until the browser has drawn it once
    const frame = requestAnimationFrame(() => {
      const moving = element.current?.getAnimations() ?? [];
      void Promise.allSettled(moving.map((animation) => animation.finished)).then(() => {
        if (current) setLast({ shown: phase === "arriving" });
      });
    });
    return () => {
      current = false;
      cancelAnimationFrame(frame);
    };
  }, [phase, element]);
  return { present: shown || phase === "leaving", phase };
}
