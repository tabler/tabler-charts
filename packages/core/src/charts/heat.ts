import { round } from '../layout.ts'
import type { StyleValue } from '../vnode.ts'

/** The shade of a mark without a value, and the pale end of the single hue. */
export const EMPTY = 'var(--tc-heat-empty,var(--tc-grid-color))'

/** A scale that shades marks by value (map regions, treemap tiles). */
export interface HeatScale {
  /** Position of a value in the domain, 0…1 (through `mid` for a scale with a middle). */
  position(v: number): number
  /** How a mark at position `t` of the scale is painted: its style and the tooltip swatch. */
  paint(t: number): { style: StyleValue; color: string }
}

/**
 * The scale from `lo` to `hi`: through the `stops` when there are any (with
 * `mid` on the middle one), else one hue, `--tc-heat-color`, from `floor`
 * (its share at `lo`) to the full color.
 */
export function heatScale(
  lo: number,
  hi: number,
  mid: number | null,
  stops: readonly string[] | undefined,
  floor: number,
): HeatScale {
  return {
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
        const from = stops[k] as string
        const color =
          u <= 0
            ? from
            : u >= 100
              ? (stops[k + 1] as string)
              : `color-mix(in oklab,${stops[k + 1]} ${u}%,${from})`
        return { style: { '--tc-cell-fill': color }, color }
      }
      const pct = round((floor + (1 - floor) * t) * 100)
      return {
        style: `--tc-heat:${pct}%`,
        color: `color-mix(in oklab,var(--tc-heat-color,var(--tc-color-1)) ${pct}%,${EMPTY})`,
      }
    },
  }
}
