import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, RenderResult, TableContext } from '../chart.ts'
import { formatDetail, getNumberFormat, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { type InsetsInput, innerRect, insets, round } from '../layout.ts'
import { type ClassValue, h } from '../vnode.ts'
import { numberCell } from './cell.ts'
import { cleanData, cleanItems } from './clean.ts'
import type { Icon } from './icons.ts'
import { groupAttrs, keyOf } from './named.ts'
import {
  type Grouped,
  type SliceGrouping,
  slicesLegend,
  type WithSlices,
  withSlices,
} from './others.ts'

/** One part of a waffle chart. */
export interface WaffleItem {
  name: string
  /** Non-negative value; negative values count as zero. */
  value: number
  /** Stable identity for keyed updates and legend toggles. Defaults to `name`. */
  id?: string
  /**
   * Custom color; overrides the palette slot via `--tc-series-color`.
   * Values that could inject CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color?: string
  /**
   * A small drawing beside the name (a logo, a flag): path data in a 24 × 24
   * box, or `{ viewBox, paths }` with colors. Needs `@tabler/charts/icons` on
   * the core.
   */
  icon?: Icon
  /** Extra classes on the group of the part. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend). */
  hidden?: boolean
}

export interface WaffleOptions extends SliceGrouping {
  /** The parts in the order they fill the grid. */
  data: readonly WaffleItem[]
  /**
   * The whole the parts belong to. Defaults to their sum; more than that
   * leaves empty cells after the last part.
   */
  total?: number
  /**
   * What one cell counts: with `unit: 10`, a value of 240 takes 24 cells and
   * the grid is as tall as the whole needs. By default a cell is an equal
   * share of the whole: one percent in a grid of ten by ten.
   */
  unit?: number
  /** Cells in a row. Defaults to `10`. */
  columns?: number
  /**
   * Rows of cells. Defaults to `10`, or with a `unit` to as many as the cells
   * need; more rows than that leave room above them, so charts side by side
   * can share one size of cell.
   */
  rows?: number
  /** Space between cells in pixels, at most half of a cell and its gap. Defaults to `3`. */
  gap?: number
  /** Corner radius of the cells. Defaults to `2`. */
  radius?: number
  /** Format of the values (tooltip, table). */
  format?: NumberFormat
  /** Extra space around the grid, in pixels. */
  padding?: InsetsInput
}

/** The chart model of a waffle: its options, with the parts as drawn (the rest grouped). */
export type WaffleModel = WithSlices<WaffleOptions>

/** The most cells in a row or a column, and in the grid: few enough to draw. */
const MAX_SIDE = 100
const MAX_CELLS = 5000

/** A part with the cells it takes: `from` up to, not including, `to`. */
interface Part extends Grouped<WaffleItem> {
  from: number
  to: number
}

const side = (value: number | undefined, fallback: number, most: number): number =>
  value !== undefined && value > 0 ? Math.min(most, Math.max(1, Math.round(value))) : fallback

const wholeOf = (options: WaffleModel, parts: readonly Grouped<WaffleItem>[]): number =>
  Math.max(
    options.total ?? 0,
    parts.reduce((sum, part) => sum + part.value, 0),
  )

/** Cells that stand for a `whole`: all of the grid, or one for every `unit`. */
function cellCount(options: WaffleModel, whole: number, columns: number): number {
  const unit = options.unit ?? 0
  if (unit <= 0) return columns * side(options.rows, 10, MAX_SIDE)
  return whole > 0 ? Math.min(MAX_CELLS, Math.max(1, Math.round(whole / unit))) : 0
}

/**
 * `cells` shared out by `values`, which add up to `whole` or less: every share
 * is rounded down, and the cells left over go to the largest fractions, so the
 * parts (and the empty rest) always fill the grid exactly.
 */
function share(values: readonly number[], whole: number, cells: number): number[] {
  if (whole <= 0) return values.map(() => 0)
  const rest = Math.max(0, whole - values.reduce((sum, value) => sum + value, 0))
  // (The nudge keeps 29 of 100 at 29 cells, where the division falls just short of it.)
  const exact = [...values, rest].map((value) => (value / whole) * cells + 1e-9)
  const counts = exact.map(Math.floor)
  let left = cells - counts.reduce((sum, count) => sum + count, 0)
  const order = exact
    .map((value, i) => ({ i, lost: value - (counts[i] as number) }))
    // Equal fractions (thirds of a hundred) go to the parts in their order.
    .sort((a, b) => (Math.abs(a.lost - b.lost) < 1e-6 ? a.i - b.i : b.lost - a.lost))
  for (const { i } of order) {
    if (left-- <= 0) break
    counts[i] = (counts[i] as number) + 1
  }
  return counts.slice(0, values.length)
}

/** The visible parts with their cells, the whole they belong to and the cells it takes. */
function layoutParts(options: WaffleModel, hidden: ReadonlySet<string>, columns: number) {
  const visible = options.slices.filter((slice) => !hidden.has(keyOf(slice.data)))
  const whole = wholeOf(options, visible)
  const cells = cellCount(options, whole, columns)
  const counts = share(
    visible.map((slice) => slice.value),
    whole,
    cells,
  )
  let next = 0
  const parts = visible.map((slice, i): Part => {
    const from = next
    next += counts[i] as number
    return { ...slice, from, to: next }
  })
  return { parts, whole, cells, taken: next }
}

function renderWaffle(options: WaffleModel, ctx: RenderContext): RenderResult {
  const { width, height, locale } = ctx
  const area = innerRect(width, height, insets(options.padding, 0))
  const columns = side(options.columns, 10, MAX_SIDE)
  const { parts, whole, cells, taken } = layoutParts(options, ctx.hidden, columns)
  const drawn = parts.filter((part) => part.to > part.from)

  // The grid has room for the hidden parts too, so its cells keep their size as the legend toggles.
  const most = cellCount(options, wholeOf(options, options.slices), columns)
  const rows = Math.max(1, Math.ceil(most / columns), side(options.rows, 1, MAX_SIDE))
  const pitch = Math.max(0, Math.min(area.width / columns, area.height / rows))
  const gap = Math.min(Math.max(0, options.gap ?? 3), pitch / 2)
  const size = pitch - gap
  const radius = Math.min(Math.max(0, options.radius ?? 2), size / 2)
  const gridWidth = pitch * columns
  const gridHeight = pitch * rows
  const left = area.x + (area.width - gridWidth) / 2
  const bottom = area.y + (area.height + gridHeight) / 2

  // Lines of the grid, from the start side and from the foot.
  const lineX = (column: number) =>
    round(ctx.rtl ? left + gridWidth - column * pitch : left + column * pitch)
  const lineY = (row: number) => round(bottom - row * pitch)
  /** The middle of a cell. Cells fill the rows from the foot, each from the start side. */
  const middle = (cell: number) => ({
    x: lineX((cell % columns) + 0.5),
    y: lineY(Math.floor(cell / columns) + 0.5),
  })

  const value = formatDetail(options.format, locale)
  const percent = getNumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const hitFor = (position: number, cell?: number): Hit => {
    const part = drawn[position] as Part
    const at = middle(cell ?? Math.floor((part.from + part.to - 1) / 2))
    const item: HitItem = {
      name: part.data.name,
      seriesIndex: part.index,
      value: part.value,
      text: `${value(part.value)} (${percent.format(part.value / whole)})`,
      ...at,
    }
    if (part.data.color) item.color = part.data.color
    // One outline around the cells of the part, along the middle of the gaps.
    const first = Math.floor(part.from / columns)
    const last = Math.floor((part.to - 1) / columns)
    const start = lineX(part.from % columns)
    const end = lineX(((part.to - 1) % columns) + 1)
    const foot = lineY(first)
    const top = lineY(last + 1)
    const d =
      first === last
        ? `M${start},${foot}H${end}V${top}H${start}Z`
        : `M${start},${foot}H${lineX(columns)}V${lineY(last)}H${end}V${top}H${lineX(0)}V${lineY(first + 1)}H${start}Z`
    return {
      index: position,
      label: part.data.name,
      title: '',
      x: at.x,
      area: { x: left, y: bottom - gridHeight, width: gridWidth, height: gridHeight },
      items: [item],
      seriesIndex: part.index,
      highlight: { kind: 'halo', d },
    }
  }

  const interaction: Interaction = {
    count: drawn.length,
    reversed: ctx.rtl === true,
    hitIndex: (position) => (drawn[position] ? hitFor(position) : null),
    hitTest(px, py) {
      if (pitch <= 0) return null
      const column = Math.floor((ctx.rtl ? left + gridWidth - px : px - left) / pitch)
      const row = Math.floor((bottom - py) / pitch)
      if (column < 0 || column >= columns || row < 0) return null
      const cell = row * columns + column
      const position = drawn.findIndex((part) => cell >= part.from && cell < part.to)
      return position < 0 ? null : hitFor(position, cell)
    },
  }

  const cellsOf = (from: number, to: number, cls: string) =>
    Array.from({ length: to - from }, (_, i) => {
      const { x, y } = middle(from + i)
      return h('rect', {
        key: i,
        class: cls,
        x: round(x - size / 2),
        y: round(y - size / 2),
        width: round(size),
        height: round(size),
        rx: round(radius),
      })
    })

  const content = h(
    'g',
    { class: 'tc-waffle' },
    parts.map((part) =>
      h('g', groupAttrs(part.data, part.index), cellsOf(part.from, part.to, 'tc-waffle-cell')),
    ),
    cells > taken &&
      h(
        'g',
        { key: 'empty', class: 'tc-waffle-empty' },
        cellsOf(taken, cells, 'tc-waffle-cell tc-waffle-cell-empty'),
      ),
  )
  return { content, interaction }
}

function waffleTable(options: WaffleModel, ctx: TableContext): DataTable {
  const visible = options.slices.filter((slice) => !ctx.hidden.has(keyOf(slice.data)))
  const whole = wholeOf(options, visible)
  const value = numberCell(options.format, ctx)
  const percent = getNumberFormat(ctx.locale, { style: 'percent', maximumFractionDigits: 1 })
  return {
    columns: ['', 'Value', 'Share'],
    rows: visible.map((slice) => [
      slice.data.name,
      value(slice.value),
      percent.format(whole > 0 ? slice.value / whole : 0),
    ]),
  }
}

/**
 * Waffle chart: parts of a whole as cells of a grid, to count rather than to
 * judge by eye. A hundred cells by default, one for each percent, filled row
 * by row from the foot in data order.
 *
 * ```ts
 * new Chart('#el', {
 *   type: waffle,
 *   data: [{ name: 'Chrome', value: 58 }, { name: 'Safari', value: 24 }, { name: 'Other', value: 18 }],
 * })
 * ```
 */
export const waffle: ChartType<WaffleOptions, WaffleModel> = {
  name: 'waffle',
  clean: cleanData(cleanItems),
  prepare: withSlices,
  render: renderWaffle,
  legend: slicesLegend,
  table: waffleTable,
  // No value labels: a part is many small cells, none of them the place for its value.
  valueLabels: { own: () => true },
}
