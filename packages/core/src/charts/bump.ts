import type { ChartType, RenderContext, TableContext } from '../chart.ts'
import { feature } from '../features.ts'
import { formatNumber, type NumberFormat } from '../format.ts'
import type { Hit, Interaction } from '../interaction.ts'
import { type InsetsInput, type Rect, round } from '../layout.ts'
import type { Point } from '../shapes/path.ts'
import { h, type VNode } from '../vnode.ts'
import {
  type CartesianOptions,
  type CategoryAxisOptions,
  cartesianLayout,
  categoryInteraction,
  type Label,
  markerShape,
  pointMark,
  resolveLabels,
  type Series,
  seriesAttrs,
  seriesKey,
  seriesTable,
  shapedClass,
  type ValueAxisOptions,
} from './cartesian.ts'
import { numberCell } from './cell.ts'
import { cleanData, cleanSeries, finite } from './clean.ts'
import { endLabels, labelIcon } from './end-labels.ts'
import { legendItems } from './named.ts'

/** One line of a bump chart: the values it is ranked by. */
export type BumpSeries = Pick<
  Series,
  | 'name'
  | 'values'
  | 'id'
  | 'color'
  | 'icon'
  | 'dash'
  | 'width'
  | 'class'
  | 'hidden'
  | 'valueLabels'
>

export interface BumpOptions {
  /**
   * The values the series are ranked by at each label; the chart works the
   * ranks out. Of two series with the same value, the one given first ranks
   * higher. A series with no value (`null`) at a label has no rank there:
   * its line starts late, stops early or breaks.
   */
  data: { labels?: readonly Label[]; series: readonly BumpSeries[] }
  /** The lowest value ranks first (times, prices, errors). Defaults to `false`: the highest does. */
  ascending?: boolean
  /** Dots on every rank, only on the last one of each line, or none. Defaults to `'all'`. */
  points?: 'none' | 'last' | 'all'
  /** Dot radius in pixels. Defaults to `4`. */
  pointRadius?: number
  /**
   * Name each line where it ends. The names take the place of the legend;
   * `false` brings the legend back. Defaults to `true`.
   */
  endLabels?: boolean
  /** Format of the values, which the tooltip and the table show beside the ranks. */
  format?: NumberFormat
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
  x?: CategoryAxisOptions
  /** The axis of the ranks, the first one at the top. */
  y?: Pick<ValueAxisOptions, 'show' | 'title' | 'grid'>
}

/** Space between the last point of a line that stops early and its name. */
const NAME_GAP = 6

type Ranks = (number | null)[][]

/** The rank of every series (by index) at every label, `null` where it has no value. */
function ranksOf({ data, ascending }: BumpOptions): Ranks {
  const ranks: Ranks = data.series.map(() => [])
  resolveLabels(data).forEach((_, i) => {
    const values = data.series.map((s) => finite(s.values[i]))
    for (const row of ranks) row.push(null)
    values
      .flatMap((value, index) => (value === null ? [] : { value, index }))
      // (The sort is stable: equal values stay in the order of the series.)
      .sort((a, b) => (ascending ? a.value - b.value : b.value - a.value))
      .forEach(({ index }, place) => {
        ;(ranks[index] as (number | null)[])[i] = place + 1
      })
  })
  return ranks
}

/**
 * What the chart draws of a series; what only other chart types know is left out.
 * So is `valueLabels`: the value labels read it from the options themselves.
 */
const plain = ({
  name,
  values,
  id,
  color,
  icon,
  dash,
  width,
  class: cls,
  hidden,
}: BumpSeries): Series =>
  ({ name, values, id, color, icon, dash, width, class: cls, hidden }) as Series

/** The ranks as series on a value axis: below zero, so that the first one is at the top. */
function asCartesian(options: BumpOptions, ranks: Ranks): CartesianOptions {
  const last = ranks.flat().reduce<number>((max, rank) => Math.max(max, rank ?? 0), 1)
  // Part of a rank left free above the first and below the last one, so that the
  // last line keeps off the labels under it; a single rank stands in the middle.
  const [above, below] = last > 1 ? [0, 0.35] : [0.5, 0.5]
  const { show, title, grid } = options.y ?? {}
  const out: CartesianOptions = {
    data: {
      labels: resolveLabels(options.data),
      series: options.data.series.map((s, index) => ({
        ...plain(s),
        values: (ranks[index] ?? []).map((rank) => (rank === null ? null : -rank)),
      })),
    },
    y: {
      ...(show === undefined ? {} : { show }),
      ...(title === undefined ? {} : { title }),
      ...(grid === undefined ? {} : { grid }),
      min: -last - below,
      max: -1 + above,
      nice: false,
      // One per rank (about as many as the axis is ranks long).
      ticks: Math.max(1, last - 0.5),
    },
  }
  if (options.x) out.x = options.x
  if (options.padding !== undefined) out.padding = options.padding
  return out
}

/** Whether the lines are named at their ends, instead of in a legend. */
const isNamed = (options: BumpOptions): boolean => options.endLabels !== false

/** The series that are hidden: with no legend to toggle them, the ones `hidden` in the data. */
const hiddenOf = (options: BumpOptions, ctx: TableContext): ReadonlySet<string> =>
  isNamed(options)
    ? new Set(options.data.series.filter((s) => s.hidden).map((s) => seriesKey(plain(s))))
    : ctx.hidden

/** A line that is level at every point, so that each change of rank is one clear turn. */
function bumpPath(points: readonly Point[]): string {
  let d = ''
  let from: Point = null
  points.forEach((point, i) => {
    if (point) {
      const [x, y] = point.map(round) as [number, number]
      if (from) {
        const middle = round((from[0] + point[0]) / 2)
        d += `C${middle},${round(from[1])},${middle},${y},${x},${y}`
      } else {
        d += `M${x},${y}`
        // A rank with a gap on both sides is a dot.
        if (!points[i + 1]) d += 'Z'
      }
    }
    from = point
  })
  return d
}

/** The names of the lines that stop before the last label, each beside its last point. */
function earlyNames(
  series: readonly Series[],
  points: readonly (readonly Point[])[],
  early: readonly number[],
  left: boolean,
  overhang: number,
  fontSize: number,
): VNode | false {
  return (
    early.length > 0 &&
    h(
      'g',
      { key: 'names', class: 'tc-end-labels', 'aria-hidden': 'true' },
      early.map((index) => {
        const s = series[index] as Series
        const [x, y] = (points[index] as Point[]).filter((p) => p != null).pop() as [number, number]
        const sign = left ? -1 : 1
        const at = x + sign * (overhang + NAME_GAP)
        const room = s.icon ? feature('icons').room(s.icon, fontSize) : 0
        const text = h(
          'text',
          {
            key: seriesKey(s),
            class: 'tc-end-label-text tc-bump-name',
            style: `transform:translate(${round(at + sign * room)}px,${round(y)}px)`,
            'text-anchor': left ? 'end' : 'start',
            dy: '0.35em',
          },
          s.name,
        )
        const icon = labelIcon(s.icon, at, y, left, room, fontSize)
        return icon ? h('g', { key: seriesKey(s) }, icon, text) : text
      }),
    )
  )
}

/**
 * Bump chart: who leads, who overtakes whom and when. The series are ranked
 * by their values at each label, and each one is a line through its ranks,
 * the first at the top. It does not show how far apart the values are (a
 * line chart does); the tooltip and the table give them beside the ranks.
 *
 * ```ts
 * new Chart('#el', {
 *   type: bump,
 *   data: {
 *     labels: ['Q1', 'Q2', 'Q3'],
 *     series: [
 *       { name: 'Atlas', values: [120, 180, 240] },
 *       { name: 'Beacon', values: [140, 160, 210] },
 *     ],
 *   },
 * })
 * ```
 */
export const bump: ChartType<BumpOptions> = {
  name: 'bump',
  clean: cleanData(cleanSeries),
  render(options, context) {
    const { points: dots = 'all' } = options
    const radius = Math.max(0, finite(options.pointRadius) ?? 4)
    const overhang = dots === 'none' ? 2 : radius + 2
    const hidden = hiddenOf(options, context)
    const ctx: RenderContext = { ...context, hidden }
    const ranks = ranksOf(options)
    const cartesian = asCartesian(options, ranks)
    const { series } = cartesian.data
    const visible = (index: number) => !hidden.has(seriesKey(series[index] as Series))

    // A line that stops early is named where it stops, the others past the plot.
    const named = isNamed(options)
    const early = ranks.flatMap((row, index) =>
      named && visible(index) && row.at(-1) === null && row.some((rank) => rank !== null)
        ? index
        : [],
    )
    const away = new Set([...hidden, ...early.map((index) => seriesKey(series[index] as Series))])
    const ends = named
      ? endLabels({ ...cartesian, endLabels: { value: false } }, { ...ctx, hidden: away }, overhang)
      : null

    const rankText = formatNumber(undefined, ctx.locale)
    const layout = cartesianLayout(ends?.options ?? cartesian, ctx, {
      scale: 'point',
      zero: false,
      overhang,
      tickFormat: (value: number) => rankText(Math.abs(value)),
    })
    const { x, y, area } = layout
    const points = ranks.map((row, index) =>
      row.map((rank, i): Point => (rank === null || !visible(index) ? null : [x.at(i), y(-rank)])),
    )

    const shape = markerShape(options)
    const marks = series.map((s, index) => {
      if (!visible(index)) return null
      const line = points[index] as Point[]
      let last = line.length - 1
      while (last >= 0 && !line[last]) last--
      return h(
        'g',
        seriesAttrs(s, index),
        h('path', { key: 'line', class: 'tc-line', d: bumpPath(line) }),
        dots !== 'none' &&
          h(
            'g',
            { key: 'points', class: 'tc-points' },
            line.map((p, i) =>
              p && (dots === 'all' || i === last)
                ? pointMark(shape, index, i, 'tc-point', round(p[0]), round(p[1]), radius, {
                    '--tc-at': revealAt(p[0], area, ctx.rtl),
                  })
                : null,
            ),
          ),
      )
    })

    const content = [
      h('defs', { key: 'defs' }, layout.clip.def),
      layout.background,
      h(
        'g',
        {
          key: 'series',
          class: ['tc-series-list', shapedClass(options)],
          'clip-path': layout.clip.url,
        },
        marks,
      ),
      layout.foreground,
      ends?.layer(points, area),
      earlyNames(
        series,
        points,
        early,
        options.x?.reverse ?? ctx.rtl === true,
        overhang,
        ctx.fontSize,
      ),
    ]
    const base = categoryInteraction(
      layout,
      cartesian,
      ctx,
      (_, i, value) => ({ x: x.at(i), y: y(value) }),
      // The line whose rank is nearest to the pointer.
      (_, py, i) => {
        const index = ranks.findIndex((row) => row[i] === Math.round(-y.invert(py)))
        return index >= 0 && visible(index) ? index : undefined
      },
    )
    return { content, interaction: readRanks(base, options, ranks, ctx) }
  },
  // Names at the ends of the lines need no legend.
  legend: (options) => (isNamed(options) ? [] : legendItems(options.data.series.map(plain))),
  valueLabels: { format: (options) => options.format },
  table(options, context, limit) {
    const ctx = { ...context, hidden: hiddenOf(options, context) }
    const table = seriesTable(
      {
        ...asCartesian(options, []),
        data: { ...options.data, series: options.data.series.map(plain) },
        y: { ...(options.format === undefined ? {} : { format: options.format }) },
      },
      ctx,
      limit,
    )
    // A file takes the values alone; the ranks follow from them.
    if (ctx.plain) return table
    const ranks = ranksOf(options).filter(
      (_, index) => !ctx.hidden.has(seriesKey(options.data.series[index] as Series)),
    )
    const read = reading(ctx)
    return {
      ...table,
      rows: table.rows.map(([name = '', ...cells], i) => [
        name,
        ...cells.map((cell, index) => read(ranks[index]?.[i], String(cell))),
      ]),
    }
  },
}

/** Writes a rank with its value: `2 (140)`; the text of a missing value as it is. */
function reading(ctx: TableContext): (rank: number | null | undefined, value: string) => string {
  const write = formatNumber(undefined, ctx.locale)
  return (rank, value) => (rank == null ? value : `${write(rank)} (${value})`)
}

/** When the line drawing in from the start side gets to `x`: 0…1. */
function revealAt(x: number, area: Rect, rtl: boolean | undefined): number {
  const share = area.width > 0 ? (x - area.x) / area.width : 0
  return Math.round(Math.min(1, Math.max(0, rtl ? 1 - share : share)) * 100) / 100
}

/** Hits that read each series' rank and its value, the first rank first. */
function readRanks(
  base: Interaction,
  options: BumpOptions,
  ranks: Ranks,
  ctx: RenderContext,
): Interaction {
  const cell = numberCell(options.format, ctx)
  const text = reading(ctx)
  const read = (hit: Hit | null): Hit | null => {
    if (!hit) return null
    const rankOf = (index: number) => ranks[index]?.[hit.index] ?? null
    // (There is nothing to read between two ranks.)
    const { cursor: _, ...rest } = hit
    return {
      ...rest,
      items: hit.items
        .map((item) => {
          const value = finite(options.data.series[item.seriesIndex]?.values[hit.index])
          return { ...item, value, text: text(rankOf(item.seriesIndex), cell(value)) }
        })
        .sort(
          (a, b) =>
            (rankOf(a.seriesIndex) ?? Number.MAX_VALUE) -
            (rankOf(b.seriesIndex) ?? Number.MAX_VALUE),
        ),
    }
  }
  return {
    ...base,
    hitIndex: (i, s) => read(base.hitIndex(i, s)),
    hitTest: (px, py) => read(base.hitTest(px, py)),
  }
}
