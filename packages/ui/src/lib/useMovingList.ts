import { useLayoutEffect, type RefCallback } from "react";
import { useAutoAnimate } from "@formkit/auto-animate/react";

/**
 * For a list whose rows change places: put the ref on the list, and a row that moves goes to its
 * new place, one that leaves fades, and the rest close up. The library needs numbers, so these
 * are `--duration-settle` and `--ease-in-out`.
 */
export function useMovingList<T extends Element>(): RefCallback<T> {
  const [ref, enable] = useAutoAnimate<T>({
    duration: 200,
    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
  });
  // it knows the system's reduced motion, and not the one pinned with data-motion
  useLayoutEffect(() => enable(document.documentElement.dataset.motion !== "reduce"));
  return ref;
}
