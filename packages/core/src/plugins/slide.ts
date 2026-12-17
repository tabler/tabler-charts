/** A range moved along its axis. */
export interface Slid {
  /** Its edges as fractions of categories, so that small steps add up. */
  a: number
  b: number
  /** The categories it stands for, both included. */
  start: number
  end: number
}

/**
 * Moves a range `by` a distance along the axis, kept within the data.
 * `places` says where the categories are, in ascending order: their times on
 * a time axis, their indexes on any other. The range keeps its length on the
 * axis, so where the data has a gap it can hold fewer or more categories, but
 * never less than `least + 1`.
 */
export function slide(
  places: readonly number[],
  [from, to]: readonly [number, number],
  by: number,
  least: number,
): Slid {
  const last = places.length - 1
  const at = (i: number) => places[Math.min(last, Math.max(0, i))] as number
  const gap = (i: number) => at(i + 1) - at(i)
  const placeOf = (index: number) => {
    const i = Math.floor(index)
    return at(i) + gap(i) * (index - i)
  }
  const indexOf = (place: number) => {
    let low = 0
    let high = last
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (at(middle) <= place) low = middle
      else high = middle - 1
    }
    return low + (gap(low) > 0 ? (place - at(low)) / gap(low) : 0)
  }
  const [left, right] = [placeOf(from), placeOf(to)]
  const shift = Math.min(at(last) - right, Math.max(at(0) - left, by))
  const a = indexOf(left + shift)
  const b = indexOf(right + shift)
  let start = Math.round(a)
  let end = Math.round(b)
  const i = Math.floor(a)
  if (b < i + 1 && gap(i) > 1.5 * (right - left)) {
    // All of it in a gap: the side it is closer to, not both.
    start = a - i < i + 1 - b ? i : i + 1
    end = start
  }
  // Too few categories: add the closest ones.
  while (end - start < Math.min(least, last)) {
    if (start > 0 && (end === last || gap(start - 1) < gap(end))) start--
    else end++
  }
  return { a, b, start, end }
}
