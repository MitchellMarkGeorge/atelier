/** Round numbers for an axis: 1, 2, 2.5 or 5 of some power of ten, two or three of them. */
export function niceTicks(max: number): number[] {
  if (!(max > 0) || !Number.isFinite(max)) return [];
  const rough = max / 2;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((part) => part * power).filter((part) => part <= rough);
  const size = step.at(-1) ?? power;
  const ticks: number[] = [];
  // counted, not added up, so that 0.1 + 0.2 never shows
  for (let index = 1; index * size <= max * (1 + 1e-9); index += 1) {
    ticks.push(Number((index * size).toPrecision(12)));
  }
  return ticks.slice(0, 4);
}
