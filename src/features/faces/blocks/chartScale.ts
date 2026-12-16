// Three evenly spaced ticks, as close as possible to the data, on a
// multiple of 1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8. Work in hundredths so
// formatting the ticks never changes the values they denote.
export function lineTicks(max: number): number[] {
  if (!max) return [0, 1, 2]
  const half = Math.ceil(Math.round(max * 100) / 2)
  const base = 10 ** Math.floor(Math.log10(Math.max(1, half)))
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
  const step = steps.map((factor) => factor * base).find((n) => Number.isInteger(n) && n >= half)
  return step ? [0, step / 100, step / 50] : [0, max / 2, max]
}

// Start with the least stride that leaves 48 px between ticks. Wider words
// can require more room. Always give the final label priority over a neighbour.
export function visibleTicks(width: number, labels: number[]): number[] {
  const last = labels.length - 1
  const dx = width / last
  const fits = (a: number, b: number) => (b - a) * dx >= Math.max(48, (labels[a] + labels[b]) / 2 + 6)
  for (let stride = 1; stride < last; stride++) {
    const ticks: number[] = []
    for (let i = 0; i < last; i += stride) ticks.push(i)
    while (ticks.length && !fits(ticks[ticks.length - 1], last)) ticks.pop()
    if (ticks.every((tick, i) => !i || fits(ticks[i - 1], tick))) return [...ticks, last]
  }
  return fits(0, last) ? [0, last] : [last]
}
