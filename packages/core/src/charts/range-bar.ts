import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, RenderResult, TableContext } from '../chart.ts'
import { bandTicks, linearTicks, type Tick, thinTicks } from '../components/axis.ts'
import { feature } from '../features.ts'
import { formatDetail, type Locale, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import type { InsetsInput } from '../layout.ts'
import { band } from '../scales/band.ts'
import { extent } from '../scales/extent.ts'
import { linear } from '../scales/linear.ts'
import { rectPath } from '../shapes/rect.ts'
import { type ClassValue, h } from '../vnode.ts'
import type { Annotation } from './annotations.ts'
import {
  type CartesianOptions,
  categoryPlaces,
  domainOf,
  finishLayout,
  seenMark,
  TICK_SPACING_X,
  tickCount,
} from './cartesian.ts'
import { cleanData, finite, isRecord, label, list, named, records } from './clean.ts'
import { axisFrame } from './frame.ts'
import { toMs } from './moment.ts'

/** Where a range starts or ends: a number, or a date (a `Date`, a timestamp, an ISO string) on a time axis. */
export type RangeValue = number | string | Date

/** One range: a bar from `from` to `to`, in the row of its `name`. */
export interface RangeBarItem {
  /** The row of the range; ranges with the same name share a row. */
  name: string
  from: RangeValue
  to: RangeValue
  /** Stable identity for keyed updates. Defaults to `name`. */
  id?: string
  /**
   * Custom color; overrides the palette slot via `--tc-series-color`.
   * Values that could inject CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color?: string
  /** Extra classes on the bar. */
  class?: ClassValue
}

/** Options for the axis the ranges run along (at the bottom). */
export interface RangeAxisOptions {
  /**
   * `'time'` reads `from` and `to` as dates or timestamps and draws
   * calendar-aware ticks. Needs `@tabler/charts/time` (included in
   * `@tabler/charts`). Defaults to `'linear'`: plain numbers.
   */
  type?: 'linear' | 'time'
  /** Align time ticks to UTC instead of local time (use it for SSR). */
  utc?: boolean
  /** Render the axis labels. Defaults to `true`. */
  show?: boolean
  /** Title of the axis, below its labels. */
  title?: string
  /** Render vertical grid lines. Defaults to `true`. */
  grid?: boolean
  /** Fixed lower bound; overrides the data. */
  min?: RangeValue
  /** Fixed upper bound. */
  max?: RangeValue
  /** Extend the domain to round tick values. Defaults to `true`. */
  nice?: boolean
  /** Approximate tick count. Defaults to one per ~80px of width. */
  ticks?: number
  /**
   * Format of the values (ticks, tooltip, table). On a time axis only a
   * function counts: it gets the timestamp in milliseconds.
   */
  format?: NumberFormat
}

/** Options for the axis of the rows (beside the plot). */
export interface RangeRowAxisOptions {
  /** Render the row names. Defaults to `true`. */
  show?: boolean
  /** Title of the axis, turned 90° beside the names. */
  title?: string
  /** Render a horizontal grid line through every row. Defaults to `false`. */
  grid?: boolean
}

/**
 * A reference line or band of a range bar chart: a moment or a value on the
 * range axis (`x: '2026-03-01'`), a period (`x: [from, to]`), a row
 * (`y: 'Design'`) or the rows from one to another (`y: ['Design', 'Testing']`).
 * With a single `x` and a single `y` it is a point in that row.
 */
export interface RangeBarAnnotation extends Omit<Annotation, 'x' | 'y'> {
  x?: RangeValue | readonly [RangeValue, RangeValue]
  y?: string | readonly [string, string]
}

export interface RangeBarOptions {
  /** The ranges, top to bottom in the order their names first come. */
  data: readonly RangeBarItem[]
  /** The axis the ranges run along. */
  x?: RangeAxisOptions
  /** The axis of the rows. */
  y?: RangeRowAxisOptions
  /** Corner radius of the bars. Defaults to `4`. */
  radius?: number
  /** Maximum bar thickness in pixels; leftover row space stays empty. Defaults to `24`. */
  maxBarWidth?: number
  /** Share of each row left empty between bars, `0…1`. Defaults to `0.3`. */
  groupPadding?: number
  /** Reference lines and bands: today, a deadline, a freeze. Needs `@tabler/charts/annotations` on the core. */
  annotations?: readonly RangeBarAnnotation[]
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
}

/** A range that can be drawn: its item, its row and its ends in axis units (lower first). */
interface Bar {
  item: RangeBarItem
  key: string
  row: number
  from: number
  to: number
}

/** The chart model: the options, with the ranges that can be drawn and their rows. */
interface RangeBarModel extends RangeBarOptions {
  timed: boolean
  rows: readonly string[]
  bars: readonly Bar[]
}

/** The shortest bar drawn, in pixels: a range with no length (a milestone) still shows. */
const MIN_LENGTH = 2

/** Pixels around the plot area that still count as hovering it. */
const HOVER_SLOP = 8

const DAY = 24 * 60 * 60 * 1000

/** A value in axis units (milliseconds on a time axis), or `null` when it has no place there. */
const position = (value: unknown, { x }: RangeBarOptions): number | null => {
  if (x?.type !== 'time') return finite(value)
  const ms = toMs(value as RangeValue, x.utc)
  return Number.isFinite(ms) ? ms : null
}

function prepare(options: RangeBarOptions): RangeBarModel {
  const timed = options.x?.type === 'time'
  const rows: string[] = []
  const index = new Map<string, number>()
  const seen = new Map<string, number>()
  const bars: Bar[] = []
  for (const item of options.data) {
    const a = position(item.from, options)
    const b = position(item.to, options)
    if (a === null || b === null) continue
    let row = index.get(item.name)
    if (row === undefined) {
      row = rows.length
      index.set(item.name, row)
      rows.push(item.name)
    }
    // Ranges that share a name (and have no id) still need keys of their own.
    const base = item.id ?? item.name
    const nth = seen.get(base) ?? 0
    seen.set(base, nth + 1)
    bars.push({
      item,
      key: nth ? `${base}/${nth}` : base,
      row,
      from: Math.min(a, b),
      to: Math.max(a, b),
    })
  }
  return { ...options, timed, rows, bars }
}

/** How the ends of the ranges read in tooltips and the table. */
function valueFormat(model: RangeBarModel, locale: Locale): (value: number) => string {
  const { format, utc } = model.x ?? {}
  if (!model.timed) return formatDetail(format, locale)
  if (typeof format === 'function') return format
  const [lo, hi] = extent(model.bars.flatMap((bar) => [bar.from, bar.to])) ?? [0, 0]
  const date = feature('dates')([lo, hi], utc, locale)
  return (value) => date(value)
}

/**
 * The annotations as the cartesian layers read them: there `y` is a value
 * on the value axis and `x` a category, here `x` runs along the ranges and
 * `y` names rows.
 */
function annotationsOf(model: RangeBarModel): Annotation[] {
  const at = (v: unknown) => position(v, model)
  return list(model.annotations)
    .filter(isRecord)
    .flatMap((a) => {
      const { x, y, ...rest } = a as RangeBarAnnotation
      const out: Annotation = { ...rest }
      if (x !== undefined) {
        const ends = Array.isArray(x) ? x.map(at) : at(x)
        if (ends === null || (Array.isArray(ends) && (ends.length !== 2 || ends.includes(null)))) {
          return []
        }
        out.y = ends as number | [number, number]
      }
      // A row is marked as a whole (a band), unless a single `x` makes it a point.
      if (y !== undefined) {
        out.x = typeof y === 'string' && (x === undefined || Array.isArray(x)) ? [y, y] : y
      }
      return [out]
    })
}

/** The range axis before the plot is placed: its domain and the ticks of a scale over it. */
function rangeAxis(
  model: RangeBarModel,
  ctx: RenderContext,
  extra: readonly number[],
): { domain: [number, number]; ticks(range: readonly [number, number]): Tick[] } {
  const options = model.x ?? {}
  const count = tickCount(options, Math.max(2, Math.round(ctx.width / TICK_SPACING_X)))
  const values = [...model.bars.flatMap((bar) => [bar.from, bar.to]), ...extra]
  const min = position(options.min, model)
  const max = position(options.max, model)
  if (!model.timed) {
    const { format } = options
    const bounds = { ...(min === null ? {} : { min }), ...(max === null ? {} : { max }) }
    const domain = domainOf(values, { ...bounds, nice: options.nice !== false }, false, count)
    return {
      domain,
      ticks: (range) => linearTicks(linear(domain, range), { count, format, locale: ctx.locale }),
    }
  }

  const time = feature('time').scale
  const utc = options.utc === true
  let [lo, hi] = extent(values) ?? [0, DAY]
  // A single moment still needs a visible range: the day around it.
  if (lo === hi) {
    lo -= DAY / 2
    hi += DAY / 2
  }
  if (min !== null) lo = min
  if (max !== null) hi = max
  if (options.nice !== false) {
    // Twice: the wider domain may call for a longer tick interval, whose
    // boundaries are then the ones the axis should end on.
    for (let pass = 0; pass < 2; pass++) {
      const [nlo, nhi] = time([lo, hi], [0, 1], { utc }).nice(count).domain
      if (min === null) lo = nlo
      if (max === null) hi = nhi
    }
  }
  const domain: [number, number] = [lo, hi]
  const { format } = options
  return {
    domain,
    ticks(range) {
      const scale = time(domain, range, { utc })
      const text =
        typeof format === 'function'
          ? (date: Date) => format(date.getTime())
          : scale.tickFormat(count, ctx.locale)
      return scale
        .ticks(count)
        .map((date) => ({ value: date.getTime(), position: scale(date), label: text(date) }))
    },
  }
}

function renderRangeBar(model: RangeBarModel, ctx: RenderContext): RenderResult {
  const { radius = 4, maxBarWidth = 24, groupPadding = 0.3, rows, bars } = model
  const { fontSize } = ctx
  const xOptions = model.x ?? {}
  const yOptions = model.y ?? {}
  const annotations = annotationsOf(model)
  // Annotations on the range axis stay in view, like targets on a value axis.
  const marked = annotations.flatMap((a) => (a.y === undefined ? [] : a.y))
  const axis = rangeAxis(model, ctx, marked)
  const showValues = xOptions.show !== false
  const showRows = yOptions.show !== false && rows.length > 0

  const probe = axis.ticks([0, 1])
  const names: Tick[] = rows.map((name) => ({ value: name, position: 0, label: name }))
  const { area, side, range } = axisFrame(ctx, {
    padding: model.padding,
    start: { ticks: showRows ? names : [], title: yOptions.title },
    below: { ticks: showValues ? probe : [], title: xOptions.title },
  })

  const across = band(rows, [area.y, area.y + area.height], {
    paddingInner: groupPadding,
    paddingOuter: groupPadding / 2,
  })
  // The ranges run from the start side: from the right in a right-to-left chart.
  const along = linear(axis.domain, range())
  const valueTicks = thinTicks(axis.ticks(along.range), 'bottom', fontSize)
  const rowTicks = showRows ? thinTicks(bandTicks(across), 'left', fontSize) : []

  // The shared layers read categories as `x` and values as `y`, whichever way they run.
  const cartesian: CartesianOptions = {
    data: { series: [] },
    x: { show: yOptions.show !== false, grid: yOptions.grid === true, title: yOptions.title },
    y: { show: showValues, grid: xOptions.grid !== false, title: xOptions.title },
    annotations,
  }
  const layout = finishLayout(cartesian, ctx, side, 0, {
    area,
    labels: rows,
    x: across,
    place: categoryPlaces(cartesian, rows),
    y: along,
    horizontal: true,
    xTicks: rowTicks,
    yTicks: valueTicks,
  })

  const thickness = Math.max(1, Math.min(maxBarWidth, across.bandwidth))
  const top = (bar: Bar) => across.at(bar.row) + (across.bandwidth - thickness) / 2
  /** The bar's ends in pixels, left first. */
  const ends = (bar: Bar): [number, number] => {
    const a = along(bar.from)
    const b = along(bar.to)
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    if (hi - lo >= MIN_LENGTH) return [lo, hi]
    const mid = (lo + hi) / 2
    return [mid - MIN_LENGTH / 2, mid + MIN_LENGTH / 2]
  }

  const text = valueFormat(model, ctx.locale)
  /** Whether higher values lie to the left: right-to-left, or on a reversed axis. */
  const leftward = along(1) < along(0)
  /** What is in sight of a bar: its box, and the end it runs to. */
  const seen = (bar: Bar) => {
    const [lo, hi] = ends(bar)
    const y = top(bar)
    return seenMark(
      {
        x: leftward ? lo : hi,
        y: y + thickness / 2,
        box: { x: lo, y, width: hi - lo, height: thickness },
      },
      along.range,
      true,
    )
  }
  const hitFor = (i: number): Hit => {
    const bar = bars[i] as Bar
    const mark = seen(bar)
    const item: HitItem = {
      name: bar.item.name,
      seriesIndex: 0,
      // The length of the range; value labels write the range itself.
      value: bar.to - bar.from,
      text: `${text(bar.from)} – ${text(bar.to)}`,
      ...mark,
    }
    if (bar.item.color) item.color = bar.item.color
    return {
      index: i,
      label: bar.item.name,
      title: '',
      x: mark.box.x + mark.box.width / 2,
      y: across.at(bar.row) + across.bandwidth / 2,
      axis: 'y',
      area,
      items: [item],
      highlight: {
        kind: 'band',
        x: area.x,
        y: across.at(bar.row),
        width: area.width,
        height: across.bandwidth,
      },
    }
  }

  const interaction: Interaction = {
    count: bars.length,
    hitIndex: (i) => (i >= 0 && i < bars.length ? hitFor(i) : null),
    hitTest(px, py) {
      if (
        px < area.x - HOVER_SLOP ||
        px > area.x + area.width + HOVER_SLOP ||
        py < area.y - HOVER_SLOP ||
        py > area.y + area.height + HOVER_SLOP
      ) {
        return null
      }
      // The bar under the pointer in its row (the one drawn last), or the nearest
      // one there. One out of sight only when the row shows no other.
      const row = across.indexAt(py)
      let found = -1
      let nearest = Number.POSITIVE_INFINITY
      let shown = false
      bars.forEach((bar, i) => {
        if (bar.row !== row) return
        const { width } = seen(bar).box
        if (shown && !width) return
        const [lo, hi] = ends(bar)
        const distance = Math.max(lo - px, px - hi, 0)
        if (distance <= nearest || (width && !shown)) {
          shown = width > 0
          nearest = distance
          found = i
        }
      })
      if (found < 0) return null
      const hit = hitFor(found)
      if (nearest === 0) hit.seriesIndex = 0
      return hit
    },
  }

  const marks = bars.map((bar) => {
    const [lo, hi] = ends(bar)
    return h('path', {
      key: bar.key,
      class: ['tc-bar', 'tc-bar-horizontal', 'tc-range-bar', bar.item.class],
      'data-series': bar.item.name,
      // A path, not a rect, so it morphs between updates (d), in Safari too.
      d: rectPath(lo, top(bar), hi - lo, thickness, Math.max(0, radius)),
      // A map, so values from data cannot inject CSS (see normalizeStyle).
      style: { '--tc-series-color': bar.item.color },
    })
  })

  const content = [
    h('defs', { key: 'defs' }, layout.clip.def),
    layout.background,
    h(
      'g',
      { key: 'series', class: 'tc-series-list tc-range-bars', 'clip-path': layout.clip.url },
      // One color slot for every range: a bar's own `color` sets it apart.
      h('g', { class: 'tc-series tc-series-1' }, marks),
    ),
    layout.foreground,
  ]
  return { content, interaction }
}

function rangeBarTable(model: RangeBarModel, ctx: TableContext, limit: number): DataTable {
  const { bars } = model
  const text = !ctx.plain
    ? valueFormat(model, ctx.locale)
    : model.timed
      ? ctx.plain.dates(
          bars.flatMap((bar) => [bar.from, bar.to]),
          model.x?.utc === true,
        )
      : String
  const shown = bars.length > limit ? bars.slice(0, limit) : bars
  return {
    columns: ['', 'From', 'To'],
    total: bars.length,
    rows: shown.map((bar) => [bar.item.name, text(bar.from), text(bar.to)]),
  }
}

/** Ranges with text for names; ends that are no number or date are left for `prepare` to drop. */
const cleanRanges = (data: unknown): unknown =>
  records(data, (r) => ({ ...named(r), from: label(r.from), to: label(r.to) }))

/**
 * Range bar (timeline) chart: one row per name with a bar from `from` to
 * `to`, along a time axis (a roadmap, a schedule) or a number axis (floating
 * bars: salary bands, temperature ranges). Ranges with the same name share
 * a row.
 *
 * ```ts
 * new Chart('#el', {
 *   type: rangeBar,
 *   data: [
 *     { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
 *     { name: 'Design', from: '2026-02-01', to: '2026-03-15' },
 *   ],
 *   x: { type: 'time' },
 * })
 * ```
 */
export const rangeBar: ChartType<RangeBarOptions, RangeBarModel> = {
  name: 'range-bar',
  clean: cleanData(cleanRanges),
  prepare,
  render: renderRangeBar,
  table: rangeBarTable,
}
