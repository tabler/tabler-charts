import type { ChartType, LegendItem, RenderContext } from '../chart.ts'
import { axis, axisSize, bandTicks, thinTicks } from '../components/axis.ts'
import { formatDetail, type Locale, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { estimateTextWidth, type InsetsInput, insets, LINE_HEIGHT, round } from '../layout.ts'
import { band } from '../scales/band.ts'
import { extent } from '../scales/extent.ts'
import { rectPath } from '../shapes/rect.ts'
import { type ClassValue, h, type StyleValue } from '../vnode.ts'
import {
  type CartesianData,
  type Label,
  labelKey,
  resolveLabels,
  type Series,
  seriesKey,
  seriesLegend,
  seriesTable,
} from './cartesian.ts'
import { cleanData, label as cleanLabel, cleanSeries, finite, isRecord, list } from './clean.ts'
import { categoryLabels } from './dates.ts'
import { axisFrame } from './frame.ts'
import { EMPTY, heatScale, shade, stopsOf } from './heat.ts'

/** A band of values drawn in one color, with its own legend entry. */
export interface HeatmapRange {
  /** Lowest value in the band (inclusive). Leave it out for "everything below `to`". */
  from?: number
  /** Value where the band ends (exclusive). Leave it out on the last band. */
  to?: number
  /**
   * Any CSS color, including `var(--tc-color-3)`.
   * Values that could inject CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color: string
  /** Legend and tooltip name, e.g. `'High'`. Defaults to the range, e.g. `10–30`. */
  name?: string
}

/**
 * A line around a block of cells, to point them out: a run of columns in one
 * row (`{ series: 'Fri', x: ['15', '18'] }`), or in the rows from one to another.
 * Its color is the text color; set `--tc-outline-color` to change it.
 */
export interface HeatmapOutline {
  /** The row, by the name of its series, or the first and the last row. */
  series: string | readonly [string, string]
  /** The column, by its label, or the first and the last column. */
  x: Label | readonly [Label, Label]
  /** Extra classes on the outline. */
  class?: ClassValue
  /** Stable identity for keyed updates. Defaults to the position in the list. */
  id?: string
}

export interface HeatmapOptions {
  /** Columns are the labels, rows are the series (first series on top). */
  data: CartesianData
  /** Value shown with the lightest shade (or the first color). Defaults to the smaller of `0` and the data minimum. */
  min?: number
  /** Value shown with the full color (or the last color). Defaults to the data maximum. */
  max?: number
  /**
   * Discrete bands of values, each in its own color and legend entry (which
   * also hides the band's cells). Takes precedence over `colors` and `colorBy`.
   */
  ranges?: readonly HeatmapRange[]
  /**
   * A continuous scale through two or more colors (any CSS color, including
   * `var(--tc-…)`), from `min` to `max`. `'diverging'` is two hues around a
   * neutral middle, for values with a sign (changes, balances): the middle
   * sits on `mid`, `0` by default, and the two ends are equally far from it
   * unless `min` or `max` is set. Values that could inject CSS are ignored, as for series colors.
   */
  colors?: 'diverging' | readonly string[]
  /** Value placed on the middle color of `colors` (e.g. `0` for changes). Defaults to `0` for `'diverging'`, else halfway. */
  mid?: number
  /**
   * `'series'` shades every row in its own palette color (with a legend of
   * the rows); `'value'` (the default) uses one hue, `--tc-heat-color`.
   */
  colorBy?: 'value' | 'series'
  /**
   * Shade the cells in this many steps above the lightest one, instead of
   * continuously (e.g. `6`): few shades are easier to tell apart and to match
   * with the `scale`. Not used with `ranges`.
   */
  levels?: number
  /**
   * The low-to-high scale below the grid, one swatch per shade (five without
   * `levels`): `true` shows it, an object names its ends (defaults `'Less'`
   * and `'More'`; with `colors`, the values at the ends). Not drawn with
   * `ranges` or `colorBy: 'series'`, which have a legend. Defaults to `false`.
   */
  scale?: boolean | { low?: string; high?: string }
  /** Space between cells in pixels, drawn as surface. Defaults to `2`. */
  gap?: number
  /** Corner radius of the cells. Defaults to `3`. */
  radius?: number
  /** Blocks of cells with a line around them. A block with a row or a column that is not shown is left out. */
  outlines?: readonly HeatmapOutline[]
  /** Format of the values (tooltip, table). */
  format?: NumberFormat
  /** Column labels: along the bottom, or above the grid with `position: 'top'`. */
  x?: {
    show?: boolean
    position?: 'top' | 'bottom'
    format?: (label: Label, index: number) => string
  }
  /** Row names on the left. */
  y?: { show?: boolean }
  /** Extra space around the grid, in pixels. */
  padding?: InsetsInput
}

/** Share of the full color at the minimum, so zero still reads as a value, not a gap. */
const FLOOR = 0.08

/** Space between the grid (or the labels below it) and the scale. */
const SCALE_GAP = 6

/** How far an outline stands from its cells, as the ring of the hovered cell does. */
const OUTSET = 2

/** One thing or a pair of them, as a pair. */
/** Class names from outside: text, or a list with the text in it. */
const classes = (v: unknown): ClassValue =>
  typeof v === 'string' ? v : Array.isArray(v) ? v.filter((c) => typeof c === 'string') : undefined

const pair = (v: unknown): readonly [unknown, unknown] | [] =>
  Array.isArray(v) ? (v.length === 2 ? (v as [unknown, unknown]) : []) : [v, v]

/** Legend key of a range. */
const rangeKey = (range: HeatmapRange, index: number): string => range.name ?? `range-${index + 1}`

/** The first range containing `v` (`from` inclusive, `to` exclusive). */
const rangeOf = (ranges: readonly HeatmapRange[], v: number): number =>
  ranges.findIndex((r) => (r.from === undefined || v >= r.from) && (r.to === undefined || v < r.to))

/** Color of a palette slot by series index, as the CSS classes would pick it. */
const slotColor = (series: Series, index: number): string =>
  series.color ?? (index < 8 ? `var(--tc-color-${index + 1})` : 'var(--tc-color-other)')

/** How one cell is painted: inline style, the tooltip swatch, and whether it is drawn empty. */
interface Paint {
  style?: StyleValue
  color: string
  empty?: boolean
}

function renderHeatmap(options: HeatmapOptions, ctx: RenderContext) {
  const { fontSize, locale } = ctx
  const { gap = 2, radius = 3 } = options
  const labels = resolveLabels(options.data)
  const formatLabel = options.x?.format ?? categoryLabels(labels, false, locale)
  const detail = formatDetail(options.format, locale)

  // Color domain.
  const all = options.data.series.flatMap((s) => s.values)
  const [dataMin, dataMax] = extent(all) ?? [0, 1]
  const scale = heatScale(options, [Math.min(0, dataMin), dataMax], FLOOR)

  const ranges = options.ranges?.length ? options.ranges : undefined
  const bySeries = !ranges && !scale.stops && options.colorBy === 'series'
  // Rows hidden from the legend (rows are legend entries when colored by series).
  const rows = bySeries
    ? options.data.series.filter((s) => !ctx.hidden.has(seriesKey(s)))
    : options.data.series
  const slot = (row: Series) => options.data.series.indexOf(row)

  // Shades in steps: the lightest for the low end, then `levels` more up to the full color.
  const levels = Math.min(64, Math.max(0, Math.floor(finite(options.levels) ?? 0)))
  /** Position on the scale, moved onto a step: through colors the nearest one, else the next one up. */
  const stepped = (t: number) =>
    levels ? (scale.stops ? Math.round(t * levels) : Math.ceil(t * levels)) / levels : t

  /** How the cell of `row` with value `v` is painted in the active color mode. */
  const paint = (v: number, row: Series): Paint => {
    if (ranges) {
      const index = rangeOf(ranges, v)
      const range = ranges[index]
      if (!range || ctx.hidden.has(rangeKey(range, index))) return { color: EMPTY, empty: true }
      return { style: { '--tc-cell-fill': range.color }, color: range.color }
    }
    const t = stepped(scale.position(v))
    const painted = scale.paint(t)
    if (!bySeries) return painted
    return { ...painted, color: shade(FLOOR + (1 - FLOOR) * t, slotColor(row, slot(row))) }
  }

  /** The legend entry of a cell when the legend lists ranges, not rows. */
  const entryOf = (v: number | null): string | undefined => {
    const index = ranges && v !== null ? rangeOf(ranges, v) : -1
    const range = ranges?.[index]
    return range && rangeKey(range, index)
  }

  // Margins for the labels, then one band per column and per row.
  const { rtl } = ctx
  const showX = options.x?.show !== false && labels.length > 0
  const showY = options.y?.show !== false && rows.length > 0
  const top = options.x?.position === 'top'
  const rowTicks = rows.map((s, i) => ({ value: i, position: 0, label: s.name }))
  // Only the first and the last column label can reach past the plot.
  const columnTicks = showX
    ? [0, labels.length - 1].map((i) => ({
        value: i,
        position: 0,
        label: formatLabel(labels[i] as Label, i),
      }))
    : []
  // The scale stands below everything else: under the grid and its column labels.
  const showScale = !!options.scale && !ranges && !bySeries && labels.length > 0 && rows.length > 0
  const swatch = Math.round(fontSize * 0.9)
  const padding = insets(options.padding)
  if (showScale) padding.bottom += Math.max(swatch, Math.ceil(fontSize * LINE_HEIGHT)) + SCALE_GAP
  const frame = axisFrame(ctx, {
    padding,
    start: { ticks: showY ? rowTicks : [] },
    below: { ticks: columnTicks, bands: labels.length },
    edge: 0,
  })
  const { side, range } = frame
  // The frame leaves room for the column labels below the grid: above it, the grid moves down by it.
  const labelsSize = axisSize('bottom', columnTicks, fontSize)
  const area = top ? { ...frame.area, y: frame.area.y + labelsSize } : frame.area
  const x = band(
    labels.map((_, i) => i),
    range(),
  )
  const y = band(
    rows.map((_, i) => i),
    [area.y, area.y + area.height],
  )
  const cellW = Math.max(0, x.bandwidth - gap)
  const cellH = Math.max(0, y.bandwidth - gap)
  const cellX = (i: number) => x.at(i) + gap / 2
  const cellY = (j: number) => y.at(j) + gap / 2
  const valueAt = (i: number, j: number) => {
    const v = rows[j]?.values[i]
    return v != null && Number.isFinite(v) ? v : null
  }

  // One hit per column; every row is an item, the hovered row is active.
  // `row` is a place among the visible rows; the hit has the index in the data.
  const hitAt = (i: number, row = 0): Hit | null => {
    if (i < 0 || i >= labels.length || rows.length === 0) return null
    const j = Math.max(0, Math.min(rows.length - 1, row))
    const items: HitItem[] = rows.map((s, r) => {
      const v = valueAt(i, r)
      const range = ranges && v !== null ? ranges[rangeOf(ranges, v)] : undefined
      const entry = entryOf(v)
      const painted = v === null ? undefined : paint(v, s)
      return {
        // A cell of a range hidden from the legend is blank.
        ...(painted?.empty ? { marked: null } : {}),
        ...(entry === undefined ? {} : { entry }),
        name: s.name,
        seriesIndex: slot(s),
        value: v,
        // With ranges, the band's name says what the value means.
        text: v === null ? '–' : range?.name ? `${detail(v)} · ${range.name}` : detail(v),
        x: cellX(i) + cellW / 2,
        y: cellY(r) + cellH / 2,
        box: { x: cellX(i), y: cellY(r), width: cellW, height: cellH },
        color: painted?.color ?? 'var(--tc-grid-color)',
      }
    })
    return {
      index: i,
      label: labelKey(labels[i] as Label),
      title: formatLabel(labels[i] as Label, i),
      x: cellX(i) + cellW / 2,
      area,
      items,
      seriesIndex: slot(rows[j] as Series),
      // A ring just outside the hovered cell.
      highlight: {
        kind: 'halo',
        d: rectPath(cellX(i) - 2, cellY(j) - 2, cellW + 4, cellH + 4, radius + 2),
      },
    }
  }

  const interaction: Interaction = {
    count: labels.length,
    reversed: rtl === true,
    // A hidden or missing series falls back to the first visible row.
    hitIndex: (i, seriesIndex) =>
      hitAt(i, rows.indexOf(options.data.series[seriesIndex ?? 0] as Series)),
    hitTest(px, py) {
      if (px < area.x || px > area.x + area.width || py < area.y || py > area.y + area.height) {
        return null
      }
      const column = Math.min(labels.length - 1, Math.floor((px - area.x) / (x.step || 1)))
      const i = rtl ? labels.length - 1 - column : column
      const j = Math.min(rows.length - 1, Math.floor((py - area.y) / (y.step || 1)))
      return hitAt(i, j)
    },
  }

  const cells = rows.map((s, j) =>
    h(
      'g',
      {
        key: seriesKey(s),
        // Colored by series, a row takes its palette slot like any series.
        class: ['tc-heatmap-row', bySeries && ['tc-series', `tc-series-${slot(s) + 1}`]],
        'data-series': s.name,
        style: bySeries ? { '--tc-series-color': s.color } : undefined,
      },
      labels.map((label, i) => {
        const v = valueAt(i, j)
        const painted = v === null ? undefined : paint(v, s)
        return h('rect', {
          key: labelKey(label),
          class: ['tc-cell', (v === null || painted?.empty) && 'tc-cell-empty'],
          'data-entry': entryOf(v),
          x: round(cellX(i)),
          y: round(cellY(j)),
          width: round(cellW),
          height: round(cellH),
          rx: round(Math.min(radius, cellW / 2, cellH / 2)),
          style: painted?.style,
        })
      }),
    ),
  )

  const columnKeys = labels.map(labelKey)
  const outlines = list(options.outlines).flatMap((o, n) => {
    if (!isRecord(o)) return []
    const across = pair(o.x).map((l) => columnKeys.indexOf(labelKey(cleanLabel(l))))
    const down = pair(o.series).map((name) => rows.findIndex((s) => s.name === name))
    if (across.length + down.length < 4 || Math.min(...across, ...down) < 0) return []
    // The corners of the block: either end may come first, in either reading direction.
    const xs = across.map(cellX)
    const ys = down.map(cellY)
    const x = Math.min(...xs) - OUTSET
    const y = Math.min(...ys) - OUTSET
    return h('rect', {
      key: typeof o.id === 'string' ? o.id : n,
      class: ['tc-heatmap-outline', classes(o.class)],
      x: round(x),
      y: round(y),
      width: round(Math.max(...xs) + cellW + OUTSET - x),
      height: round(Math.max(...ys) + cellH + OUTSET - y),
      rx: round(Math.min(radius, cellW / 2, cellH / 2) + OUTSET),
    })
  })

  /** The scale: a name, one swatch per shade from low to high, a name; on the end side. */
  function scaleKey() {
    const names = typeof options.scale === 'object' ? options.scale : {}
    const low = names.low ?? (scale.stops ? detail(scale.lo) : 'Less')
    const high = names.high ?? (scale.stops ? detail(scale.hi) : 'More')
    const steps = levels || 4
    const lowWidth = estimateTextWidth(low, fontSize)
    const highWidth = estimateTextWidth(high, fontSize)
    const swatches = (steps + 1) * (swatch + gap) - gap
    const total = lowWidth + SCALE_GAP + swatches + SCALE_GAP + highWidth
    const end = area.x + area.width
    // It ends with the grid; wider than the grid, it starts where the row names do.
    const room = rtl ? ctx.width - end - padding.right : area.x - padding.left
    const x0 = Math.max(area.x - room, end - total)
    // Read from the other side, it is mirrored: the low end stays on the start side.
    const at = (x: number) => (rtl ? area.x + end - x : x)
    const below = top ? 0 : labelsSize
    const cy = area.y + area.height + below + SCALE_GAP + swatch / 2
    const text = (name: string, x: number) =>
      h(
        'text',
        {
          class: 'tc-tick-label',
          x: round(at(x)),
          y: round(cy),
          dy: '0.32em',
          'text-anchor': 'middle',
        },
        name,
      )
    return h(
      'g',
      { key: 'scale', class: 'tc-heatmap-scale', 'aria-hidden': 'true' },
      text(low, x0 + lowWidth / 2),
      Array.from({ length: steps + 1 }, (_, k) => {
        const x = x0 + lowWidth + SCALE_GAP + k * (swatch + gap)
        return h('rect', {
          key: k,
          class: 'tc-cell',
          x: round(rtl ? at(x) - swatch : x),
          y: round(cy - swatch / 2),
          width: swatch,
          height: swatch,
          rx: round(Math.min(radius, swatch / 2)),
          style: scale.paint(k / steps).style,
        })
      }),
      text(high, x0 + total - highWidth / 2),
    )
  }

  const xTicks = showX
    ? thinTicks(
        bandTicks(x, (_, i) => formatLabel(labels[i] as Label, i)),
        top ? 'top' : 'bottom',
        fontSize,
      )
    : []
  const yTicks = showY ? bandTicks(y, (_, j) => rows[j]?.name ?? '') : []

  const content = [
    h('g', { class: 'tc-heatmap-cells' }, cells),
    showX && axis({ position: top ? 'top' : 'bottom', ticks: xTicks, area }),
    showY && axis({ position: side, ticks: yTicks, area }),
    outlines.length > 0 &&
      h('g', { key: 'outlines', class: 'tc-heatmap-outlines', 'aria-hidden': 'true' }, outlines),
    showScale && scaleKey(),
  ]
  return { content, interaction }
}

/** Legend: the ranges, or the rows when colored by series; none for a single scale. */
function heatmapLegend(options: HeatmapOptions): LegendItem[] {
  const { ranges } = options
  if (ranges?.length) {
    // The legend is asked with the whole config, so the names follow its locale.
    const value = formatDetail(options.format, (options as { locale?: Locale }).locale)
    return ranges.map((range, index) => ({
      key: rangeKey(range, index),
      name:
        range.name ??
        (range.from === undefined
          ? `< ${value(range.to ?? 0)}`
          : range.to === undefined
            ? `≥ ${value(range.from)}`
            : `${value(range.from)}–${value(range.to)}`),
      index,
      color: range.color,
    }))
  }
  if (stopsOf(options.colors)) return []
  return options.colorBy === 'series' ? seriesLegend(options.data) : []
}

/**
 * Heatmap: a grid of cells, one row per series and one column per label,
 * shaded from light to the full color by value (a single hue, so it reads
 * as magnitude). Set the hue with `--tc-heat-color`, or color the cells by
 * `ranges` of values, a `colors` scale (`'diverging'` for values with a sign),
 * or one palette color per row with `colorBy: 'series'`.
 *
 * ```ts
 * new Chart('#el', {
 *   type: heatmap,
 *   data: { labels: ['W1', 'W2', 'W3'], series: [{ name: 'Mon', values: [2, 4, 0] }] },
 * })
 * ```
 */
export const heatmap: ChartType<HeatmapOptions> = {
  name: 'heatmap',
  clean: cleanData(cleanSeries),
  render: renderHeatmap,
  legend: heatmapLegend,
  colors: () => 'value',
  valueLabels: { marks: 'cell', format: (options) => options.format },
  // Cells are formatted as in the tooltip: `format` is the value format here, not `y.format`.
  table: (options, ctx, limit) =>
    seriesTable(
      { data: options.data, ...(options.x ? { x: options.x } : {}), y: { format: options.format } },
      ctx,
      limit,
    ),
}
