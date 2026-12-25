import type { ChartType } from '../chart.ts'
import { formatNumber, type Locale, type NumberFormat } from '../format.ts'
import type { InsetsInput } from '../layout.ts'
import { niceDomain, ticks } from '../scales/ticks.ts'
import { barPath, hbarPath } from '../shapes/bar.ts'
import { type ClassValue, h } from '../vnode.ts'
import type { Annotation } from './annotations.ts'
import {
  type CartesianOptions,
  type CategoryAxisOptions,
  cartesianLayout,
  categoryInteraction,
  seriesTable,
  type ValueAxisOptions,
} from './cartesian.ts'
import { cleanData, finite, isRecord, list, named, text } from './clean.ts'
import { horizontalLayout } from './horizontal.ts'
import type { Icon } from './icons.ts'
import { groupAttrs, keyOf, legendItems, type Named } from './named.ts'

/** A bin that is already counted: how many values lie from `from` up to `to`. */
export interface HistogramBin {
  from: number
  to: number
  /** How many values the bin holds. */
  value: number
}

/** One of two sets of values that share the bins, e.g. women and men. */
export interface HistogramGroup {
  name: string
  /** The values of the group to count, or its bins, already counted. */
  values: readonly number[] | readonly HistogramBin[]
  /** Stable identity for keyed updates and the legend. Defaults to the name. */
  id?: string
  /** Any CSS color; by default the group takes a color of the palette. */
  color?: string
  /**
   * A small drawing beside the name (a logo, a flag): path data in a 24 × 24
   * box, or `{ viewBox, paths }` with colors. Needs `@tabler/charts/icons` on
   * the core.
   */
  icon?: Icon
  /** Extra classes on the group. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend). */
  hidden?: boolean
}

export interface HistogramOptions {
  /**
   * The values to count, in any order; the chart sorts them into bins. Or the
   * bins themselves, `[{ from, to, value }]`, when they are counted elsewhere.
   * Or two groups, `[{ name, values }, { name, values }]`, that share the bins
   * and stand back to back: the first one grows to the start side (left, or
   * down), the second one to the other, as in a population pyramid.
   */
  data: readonly number[] | readonly HistogramBin[] | readonly HistogramGroup[]
  /**
   * About how many bins to make (their edges fall on round numbers, so there
   * may be a few more or fewer), or the edges themselves, e.g. `[0, 18, 65, 100]`:
   * values outside them are left out. By default the number of bins follows
   * the number of values. Not used when the data is bins.
   */
  bins?: number | readonly number[]
  /**
   * `'horizontal'` stacks the bins along y, the lowest at the bottom, with
   * bars growing sideways. Defaults to `'vertical'`.
   */
  orientation?: 'vertical' | 'horizontal'
  /** Pixels between two bars. Defaults to `1`. */
  gap?: number
  /** Corner radius of the bars, at the end they grow to. Defaults to `0`. */
  radius?: number
  /** Name of the count in the tooltip and the table, without groups. Defaults to `'Count'`. */
  name?: string
  /** How the edges of a bin are written, as `10–20`. */
  format?: NumberFormat
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
  /** The axis of the bins (along y when `horizontal`). */
  x?: CategoryAxisOptions
  /** The axis of the counts (along x when `horizontal`). */
  y?: ValueAxisOptions
  /** Reference lines and bands, e.g. a limit for the count. */
  annotations?: readonly Annotation[]
}

const COLOR = 'var(--tc-histogram-color,var(--tc-color-1))'
/** More bins than this are never made from a number of bins. */
const MAX_BINS = 200

/** A bin as it is drawn: its range. */
interface Range {
  from: number
  to: number
}

/** What the chart draws: the bins, and how many values each group has in each of them. */
interface Model {
  bins: Range[]
  /** One entry without groups (`named` is not set), else one per group, two at most. */
  groups: { named?: Named; counts: number[] }[]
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

/** The counted bins in a list, in order; the rest of the list is left out. */
const counted = (values: readonly unknown[]): (Range & { count: number })[] =>
  values
    .flatMap((bin) => {
      if (!isRecord(bin)) return []
      const from = finite(bin.from)
      const to = finite(bin.to)
      if (from === null || to === null || !(to > from)) return []
      return { from, to, count: Math.max(0, finite(bin.value) ?? 0) }
    })
    .sort((a, b) => a.from - b.from)

/** How many of `values` lie in each of `bins`; a value on an edge belongs to the bin above it. */
function count(values: readonly number[], bins: readonly Range[]): number[] {
  const counts = bins.map(() => 0)
  const last = bins.length - 1
  for (const value of values) {
    // The last bin that does not start above the value.
    let lo = 0
    let hi = last
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if ((bins[mid] as Range).from <= value) lo = mid
      else hi = mid - 1
    }
    const bin = bins[lo]
    // The highest value of all belongs to the last bin.
    if (bin && value >= bin.from && value <= bin.to) (counts[lo] as number)++
  }
  return counts
}

/** The bins and the counts of the data: of its values, its bins, or its two groups. */
function modelOf(options: HistogramOptions): Model {
  const data: readonly unknown[] = options.data
  const given = data
    .filter(
      (item): item is Named & { values: unknown[] } => isRecord(item) && Array.isArray(item.values),
    )
    .slice(0, 2)
  const sets: { named?: Named; values: readonly unknown[] }[] = given.length
    ? given.map((group) => ({ named: group, values: group.values }))
    : [{ values: data }]
  const parts = sets.map((set) => {
    const bins = set.values.some(isRecord) ? counted(set.values) : null
    return { ...set, bins, numbers: bins ? [] : set.values.flatMap((value) => finite(value) ?? []) }
  })

  let bins: Range[]
  if (parts.some((part) => part.bins)) {
    // Counted bins are taken as they are; groups share them by where they start.
    const byStart = new Map<number, Range>()
    for (const part of parts)
      for (const { from, to } of part.bins ?? [])
        if (!byStart.has(from)) byStart.set(from, { from, to })
    bins = [...byStart.values()].sort((a, b) => a.from - b.from)
  } else {
    const all = parts.flatMap((part) => part.numbers)
    const edges = all.length ? edgesOf(all, options.bins) : []
    bins = edges.slice(0, -1).map((from, i) => ({ from, to: edges[i + 1] as number }))
  }
  return {
    bins,
    groups: parts.map((part) => {
      const starts = new Map(part.bins?.map((bin) => [bin.from, bin.count]))
      const counts = part.bins
        ? bins.map((bin) => starts.get(bin.from) ?? 0)
        : count(part.numbers, bins)
      return part.named ? { named: part.named, counts } : { counts }
    }),
  }
}

/** The bins as series over their ranges, for the shared axes, tooltip and table. */
function asCartesian(
  options: HistogramOptions,
  { bins, groups }: Model,
  locale: Locale,
  /** The highest bin first: down the y axis of a horizontal chart. */
  flipped = false,
): CartesianOptions {
  const edge = formatNumber(options.format, locale)
  const order = <T>(items: readonly T[]): T[] => (flipped ? [...items].reverse() : [...items])
  const out: CartesianOptions = {
    data: {
      labels: order(bins).map((bin) => `${edge(bin.from)}–${edge(bin.to)}`),
      series: groups.map(({ named: group, counts }) => ({
        ...(group ?? {}),
        name: group ? group.name : (options.name ?? 'Count'),
        values: order(counts),
      })),
    },
  }
  if (options.x) out.x = options.x
  if (options.y) out.y = options.y
  if (options.padding !== undefined) out.padding = options.padding
  if (options.annotations) out.annotations = options.annotations
  return out
}

/** The named groups of the data, for the legend. */
const groupsOf = (options: HistogramOptions): Named[] =>
  modelOf(options).groups.flatMap((group) => group.named ?? [])

/**
 * Histogram: how the values of one measure are spread. The values are sorted
 * into bins side by side, and each bar is as long as the number of values in
 * its bin (`--tc-histogram-color`). Two groups stand back to back around a
 * shared axis, in their own colors: with `orientation: 'horizontal'`, a
 * population pyramid.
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
  clean: (options) => {
    const values = (data: unknown): unknown[] =>
      list(data).flatMap((value) => (isRecord(value) ? value : (finite(value) ?? [])))
    return {
      ...cleanData((data) =>
        values(data).map((item) =>
          isRecord(item) && Array.isArray(item.values)
            ? { ...named(item), values: values(item.values), hidden: item.hidden === true }
            : item,
        ),
      )(options),
      bins: Array.isArray(options.bins)
        ? options.bins.flatMap((edge) => finite(edge) ?? [])
        : (finite(options.bins) ?? undefined),
      name: options.name == null ? undefined : text(options.name),
    }
  },
  render(options, ctx) {
    const gap = Math.max(0, finite(options.gap) ?? 1)
    const radius = Math.max(0, finite(options.radius) ?? 0)
    const horizontal = options.orientation === 'horizontal'
    const model = modelOf(options)
    const { groups } = model
    const cartesian = asCartesian(options, model, ctx.locale, horizontal)
    const series = cartesian.data.series
    // Two groups stand back to back: the first one is drawn below zero.
    const mirrored = groups.length === 2
    const sign = (g: number) => (mirrored && g === 0 ? -1 : 1)
    const shown = (g: number) => !groups[g]?.named || !ctx.hidden.has(keyOf(groups[g].named))
    // The same room on both sides, so the shared axis stays in the middle.
    const reach = Math.max(1, ...groups.flatMap((group, g) => (shown(g) ? group.counts : [])))
    const tick = formatNumber(options.y?.format, ctx.locale)
    const layout = (horizontal ? horizontalLayout : cartesianLayout)(cartesian, ctx, {
      scale: 'band',
      zero: true,
      paddingInner: 0,
      paddingOuter: 0,
      ...(mirrored
        ? { values: [-reach, reach], tickFormat: (value: number) => tick(Math.abs(value)) }
        : {}),
    })
    const { x, y } = layout
    // A bar never gives all of its room to the gap.
    const width = Math.max(x.bandwidth / 2, x.bandwidth - gap)
    const start = (i: number) => x.at(i) + (x.bandwidth - width) / 2
    const zero = y(0)

    const interaction = categoryInteraction(layout, cartesian, ctx, (g, i, value) => {
      const end = y(sign(g) * value)
      const along = { from: Math.min(zero, end), size: Math.abs(end - zero) }
      const color = groups[g]?.named ? {} : { color: COLOR }
      return horizontal
        ? {
            x: end,
            y: start(i) + width / 2,
            box: { x: along.from, y: start(i), width: along.size, height: width },
            ...color,
          }
        : {
            x: start(i) + width / 2,
            y: end,
            box: { x: start(i), y: along.from, width, height: along.size },
            ...color,
          }
    })

    const draw = horizontal ? hbarPath : barPath
    const marks = groups.map((group, g) => {
      if (!shown(g)) return null
      const counts = series[g]?.values ?? []
      const bins = horizontal ? [...model.bins].reverse() : model.bins
      return h(
        'g',
        group.named
          ? groupAttrs(group.named, g)
          : { key: 'count', class: 'tc-series tc-histogram-count' },
        bins.map((bin, i) =>
          h('path', {
            key: bin.from,
            class: 'tc-histogram-bar',
            d: draw(start(i), width, zero, y(sign(g) * (counts[i] ?? 0)), radius),
          }),
        ),
      )
    })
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
  legend: (options) => legendItems(groupsOf(options)),
  table: (options, ctx, limit) =>
    seriesTable(asCartesian(options, modelOf(options), ctx.locale), ctx, limit),
}
