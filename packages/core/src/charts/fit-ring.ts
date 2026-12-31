const HALF_PI = Math.PI / 2

/** Largest radius under a `maxSize` option (a diameter in pixels); without a usable one there is no limit. */
export const maxRadius = (maxSize: number | undefined): number =>
  (maxSize as number) > 0 ? (maxSize as number) / 2 : Infinity

/**
 * Radius and center that fit the swept ring into `area`, plus the text around
 * its center (from `textTop` to `textBottom`, from `textLeft` to `textRight`,
 * in pixels): a dial or half ring is centered by its own outline, not by the
 * full circle it is cut from. The radius stays within `limit`.
 */
export function fitRing(
  area: { x: number; y: number; width: number; height: number },
  start: number,
  sweep: number,
  limit: number,
  textTop: number,
  textBottom: number,
  textLeft = 0,
  textRight = 0,
): { outer: number; cx: number; cy: number } {
  // Points of the outline, in units of the outer radius: both ends of the arc
  // and every axis extreme it passes; the origin covers the inner edge.
  const unit: [number, number][] = [[0, 0]]
  const end = start + sweep
  unit.push([Math.sin(start), -Math.cos(start)], [Math.sin(end), -Math.cos(end)])
  // (At most a full turn of them: a huge start angle is beyond what adding a quarter turn changes.)
  for (let a = Math.ceil(start / HALF_PI) * HALF_PI, n = 0; n < 5 && a <= end + 1e-9; n++) {
    unit.push([Math.sin(a), -Math.cos(a)])
    a += HALF_PI
  }
  let outer = Math.min(limit, area.width / 2, area.height / 2)
  let box = { x0: 0, y0: 0, x1: 0, y1: 0 }
  // The text does not scale with the radius, so converge in a few rounds.
  for (let i = 0; i < 4; i++) {
    box = { x0: textLeft, y0: textTop, x1: textRight, y1: textBottom }
    for (const [x, y] of unit) {
      box.x0 = Math.min(box.x0, x * outer)
      box.x1 = Math.max(box.x1, x * outer)
      box.y0 = Math.min(box.y0, y * outer)
      box.y1 = Math.max(box.y1, y * outer)
    }
    const scale = Math.min(area.width / (box.x1 - box.x0), area.height / (box.y1 - box.y0))
    // (Also with no room at all, where there is nothing to scale.)
    if (!(Math.abs(scale - 1) >= 1e-3) || scale === Infinity) break
    outer = Math.max(0, Math.min(limit, outer * scale))
  }
  return {
    outer,
    cx: area.x + (area.width - (box.x1 - box.x0)) / 2 - box.x0,
    cy: area.y + (area.height - (box.y1 - box.y0)) / 2 - box.y0,
  }
}
