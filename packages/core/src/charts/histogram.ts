import type { ChartType } from '../chart.ts'
import { formatNumber, type Locale, type NumberFormat } from '../format.ts'
import type { InsetsInput } from '../layout.ts'
import { niceDomain, ticks } from '../scales/ticks.ts'
import { barPath } from '../shapes/bar.ts'
import { h } from '../vnode.ts'
import type { Annotation } from './annotations.ts'
import {
  type CartesianOptions,
  type CategoryAxisOptions,
  cartesianLayout,
  categoryInteraction,
  seriesTable,
  type ValueAxisOptions,
} from './cartesian.ts'
import { cleanData, finite, isRecord, list, text } from './clean.ts'

/** A bin that is already counted: how many values lie from `from` up to `to`. */
export interface HistogramBin {
  from: number
  to: number
  /** How many values the bin holds. */
  value: number
}

export interface HistogramOptions {
  /**
   * The values to count, in any order; the chart sorts them into bins. Or the
   * bins themselves, `[{ from, to, value }]`, when they are counted elsewhere.
   */
  data: readonly number[] | readonly HistogramBin[]
  /**
   * About how many bins to make (their edges fall on round numbers, so there
   * may be a few more or fewer), or the edges themselves, e.g. `[0, 18, 65, 100]`:
   * values outside them are left out. By default the number of bins follows
   * the number of values. Not used when `data` is a list of bins.
   */
  bins?: number | readonly number[]
  /** Pixels between two bars. Defaults to `1`. */
  gap?: number
  /** Corner radius of the bars, at the top. Defaults to `0`. */
  radius?: number
  /** Name of the count in the tooltip and the table. Defaults to `'Count'`. */
  name?: string
  /** How the edges of a bin are written, as `10–20`. */
  format?: NumberFormat
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
  x?: CategoryAxisOptions
  y?: ValueAxisOptions
  /** Reference lines and bands, e.g. a limit for the count. */
  annotations?: readonly Annotation[]
}

const COLOR = 'var(--tc-histogram-color,var(--tc-color-1))'
/** More bins than this are never made from a number of bins. */
const MAX_BINS = 200

/** A bin as it is drawn. */
interface Bin {
  from: number
  to: number
  count: number
}

/** The edges of the bins for `values`: the given ones, or round numbers around the values. */
function edgesOf(values: readonly number[], bins: HistogramOptions['bins']): number[] {
  if (Array.isArray(bins)) {
    return [...new Set(bins.flatMap((edge) => finite(edge) ?? []))].sort((a, b) => a - b)
  }
  let min = Infinity
  let max = -Infinity
  for (const value of values) {
    if (value < min) min = value
    if (value > max) max = value
  }
  if (min === max) return [min, min + 1]
  // Sturges' rule: one more bin each time the number of values doubles.
  const auto = Math.ceil(Math.log2(values.length)) + 1
  const count = Math.min(MAX_BINS, Math.max(1, Math.floor(finite(bins) ?? auto)))
  const [lo, hi] = niceDomain(min, max, count)
  const edges = ticks(lo, hi, count)
  // Round edges that stop short of the values still take every one of them.
  if (!(edges[0] !== undefined && edges[0] <= min)) edges.unshift(min)
  if ((edges[edges.length - 1] as number) < max) edges.push(max)
  return edges
}

/** The bins of the chart: the given ones in order, or the values counted between the edges. */
function binsOf(options: HistogramOptions): Bin[] {
  const data: readonly unknown[] = options.data
  if (data.some(isRecord)) {
    return data
      .flatMap((bin) => {
        if (!isRecord(bin)) return []
        const from = finite(bin.from)
        const to = finite(bin.to)
        if (from === null || to === null || !(to > from)) return []
        return { from, to, count: Math.max(0, finite(bin.value) ?? 0) }
      })
      .sort((a, b) => a.from - b.from)
  }
  const values = data.flatMap((value) => finite(value) ?? [])
  if (!values.length) return []
  const edges = edgesOf(values, options.bins)
  const bins = edges.slice(0, -1).map((from, i) => ({ from, to: edges[i + 1] as number, count: 0 }))
  const last = bins.length - 1
  if (last < 0) return []
  for (const value of values) {
    if (value < (edges[0] as number) || value > (edges[last + 1] as number)) continue
    // The last edge that is not above the value; the highest value belongs to the last bin.
    let lo = 0
    let hi = last
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if ((edges[mid] as number) <= value) lo = mid
      else hi = mid - 1
    }
    ;(bins[lo] as Bin).count++
  }
  return bins
}

/** The bins as one series over their ranges, for the shared axes, tooltip and table. */
function asCartesian(
  options: HistogramOptions,
  bins: readonly Bin[],
  locale: Locale,
): CartesianOptions {
  const edge = formatNumber(options.format, locale)
  const out: CartesianOptions = {
    data: {
      labels: bins.map((bin) => `${edge(bin.from)}–${edge(bin.to)}`),
      series: [{ name: options.name ?? 'Count', values: bins.map((bin) => bin.count) }],
    },
  }
  if (options.x) out.x = options.x
  if (options.y) out.y = options.y
  if (options.padding !== undefined) out.padding = options.padding
  if (options.annotations) out.annotations = options.annotations
  return out
}

/**
 * Histogram: how the values of one measure are spread. The values are sorted
 * into bins side by side, and each bar is as tall as the number of values in
 * its bin (`--tc-histogram-color`).
 *
 * ```ts
 * new Chart('#el', {
 *   type: histogram,
 *   data: [12, 15, 21, 22, 24, 30, 31, 33, 38, 47],
 *   bins: 5,
 * })
 * ```
 */
export const histogram: ChartType<HistogramOptions> = {
  name: 'histogram',
  clean: (options) => ({
    ...cleanData((data) =>
      list(data).flatMap((value) => (isRecord(value) ? value : (finite(value) ?? []))),
    )(options),
    bins: Array.isArray(options.bins)
      ? options.bins.flatMap((edge) => finite(edge) ?? [])
      : (finite(options.bins) ?? undefined),
    name: options.name == null ? undefined : text(options.name),
  }),
  render(options, ctx) {
    const gap = Math.max(0, finite(options.gap) ?? 1)
    const radius = Math.max(0, finite(options.radius) ?? 0)
    const bins = binsOf(options)
    const cartesian = asCartesian(options, bins, ctx.locale)
    const layout = cartesianLayout(cartesian, ctx, {
      scale: 'band',
      zero: true,
      paddingInner: 0,
      paddingOuter: 0,
    })
    const { x, y } = layout
    // A bar never gives all of its room to the gap.
    const width = Math.max(x.bandwidth / 2, x.bandwidth - gap)
    const left = (i: number) => x.at(i) + (x.bandwidth - width) / 2

    const interaction = categoryInteraction(layout, cartesian, ctx, (_, i) => {
      const top = y((bins[i] as Bin).count)
      return {
        x: left(i) + width / 2,
        y: top,
        box: { x: left(i), y: top, width, height: Math.max(0, y(0) - top) },
        color: COLOR,
      }
    })

    const marks = bins.map((bin, i) =>
      h('path', {
        key: bin.from,
        class: 'tc-histogram-bar',
        d: barPath(left(i), width, y(0), y(bin.count), radius),
      }),
    )
    const content = [
      h('defs', { key: 'defs' }, layout.clip.def),
      layout.background,
      h(
        'g',
        { key: 'series', class: 'tc-series-list tc-histogram-bars', 'clip-path': layout.clip.url },
        marks,
      ),
      layout.foreground,
    ]
    return { content, interaction }
  },
  table: (options, ctx, limit) =>
    seriesTable(asCartesian(options, binsOf(options), ctx.locale), ctx, limit),
}
