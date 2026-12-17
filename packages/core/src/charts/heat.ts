import { round } from '../layout.ts'
import type { StyleValue } from '../vnode.ts'
import { finite } from './clean.ts'

/** The shade of a mark without a value, and the pale end of the single hue. */
export const EMPTY = 'var(--tc-heat-empty,var(--tc-grid-color))'

/** `colors: 'diverging'`: two hues around a neutral middle. */
const DIVERGING = ['var(--tc-color-1)', 'var(--tc-grid-color)', 'var(--tc-color-8)']

/** What a chart type that shades marks by value lets its users set. */
export interface HeatOptions {
  min?: number | undefined
  max?: number | undefined
  colors?: 'diverging' | readonly string[] | undefined
  mid?: number | undefined
}

/** A scale that shades marks by value (heatmap cells, days, map regions, treemap tiles). */
export interface HeatScale {
  /** The values at its two ends. */
  lo: number
  hi: number
  /** The colors it runs through; `undefined` for one hue. */
  stops: readonly string[] | undefined
  /** Position of a value in the domain, 0…1 (through `mid` for a scale with a middle). */
  position(v: number): number
  /** How a mark at position `t` of the scale is painted: its style and the tooltip swatch. */
  paint(t: number): { style: StyleValue; color: string }
}

/** The colors of a scale; `undefined` with less than two (what is no text does not count). */
export function stopsOf(colors: unknown): readonly string[] | undefined {
  if (colors === 'diverging') return DIVERGING
  const stops = Array.isArray(colors)
    ? colors.filter((c): c is string => typeof c === 'string' && c.trim() !== '')
    : []
  return stops.length >= 2 ? stops : undefined
}

/**
 * The scale over the values of a chart (`from` to `to`), unless `min` or `max`
 * is set: through `colors`, with `mid` on the middle one, else one hue,
 * `--tc-heat-color`, from `floor` (its share at the low end) to the full color.
 */
export function heatScale(
  options: HeatOptions,
  [from, to]: readonly [number, number],
  floor: number,
): HeatScale {
  const stops = stopsOf(options.colors)
  const diverging = stops === DIVERGING
  const min = finite(options.min)
  const max = finite(options.max)
  const mid = finite(options.mid) ?? (diverging ? 0 : null)
  let lo = min ?? from
  let hi = Math.max(max ?? to, lo)
  if (diverging && mid !== null) {
    // The ends are equally far from the middle, so both hues mean the same distance.
    const reach = Math.max(hi - mid, mid - lo)
    if (min === null) lo = mid - reach
    if (max === null) hi = mid + reach
  }
  return {
    lo,
    hi,
    stops,
    position(v) {
      const t =
        stops && mid !== null && lo < mid && mid < hi
          ? v <= mid
            ? ((v - lo) / (mid - lo)) * 0.5
            : 0.5 + ((v - mid) / (hi - mid)) * 0.5
          : hi > lo
            ? (v - lo) / (hi - lo)
            : v > lo
              ? 1
              : 0
      return Math.min(1, Math.max(0, t))
    },
    paint(t) {
      if (stops) {
        const at = t * (stops.length - 1)
        const k = Math.min(stops.length - 2, Math.floor(at))
        const u = round((at - k) * 100)
        const color =
          u <= 0
            ? (stops[k] as string)
            : u >= 100
              ? (stops[k + 1] as string)
              : `color-mix(in oklab,${stops[k + 1]} ${u}%,${stops[k]})`
        return { style: { '--tc-cell-fill': color }, color }
      }
      const share = floor + (1 - floor) * t
      return { style: `--tc-heat:${round(share * 100)}%`, color: shade(share) }
    },
  }
}

/** The color at `share` (0…1) of the way from the empty shade to `color`. */
export const shade = (share: number, color = 'var(--tc-heat-color,var(--tc-color-1))'): string =>
  `color-mix(in oklab,${color} ${round(share * 100)}%,${EMPTY})`
