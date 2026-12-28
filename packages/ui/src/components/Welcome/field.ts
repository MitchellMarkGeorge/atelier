/** the grid's step, and the widest a diamond gets, in pixels */
export const STEP = 15;
const WIDEST = 12;
/** how far from the pointer the diamonds grow */
const REACH = 140;

/** How wide the diamond at a point is: a slow wave, nothing in the middle, more by the pointer. */
export function diamondWidth(
  x: number,
  y: number,
  width: number,
  height: number,
  seconds: number,
  pointer?: { x: number; y: number },
): number {
  // the middle stays empty, so the words are always on the plain surface
  const fromMiddle = Math.hypot((x - width / 2) / (width / 2), (y - height / 2) / (height / 2));
  const edge = Math.min(1, Math.max(0, (fromMiddle - 0.55) / 0.6));
  if (edge === 0) return 0;
  const wave =
    0.5 +
    0.25 * Math.sin(x / 130 + y / 210 + seconds * 0.35) +
    0.25 * Math.sin(y / 95 - x / 260 - seconds * 0.25);
  const near = pointer ? Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / REACH) : 0;
  return WIDEST * Math.min(1, edge * (wave + 0.35 * near));
}
