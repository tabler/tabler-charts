import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, RenderResult, TableContext } from '../chart.ts'
import { feature } from '../features.ts'
import { formatDetail, formatNumber, getNumberFormat, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { type InsetsInput, innerRect, insets } from '../layout.ts'
import { arcNode, centerProps, countNode, sweep } from '../render/sweep.ts'
import { arcCentroid, arcPathStable, DEG, HALO, padAngleForGap } from '../shapes/arc.ts'
import { type ClassValue, h } from '../vnode.ts'
import { numberCell } from './cell.ts'
import { cleanData, cleanItems } from './clean.ts'
import { maxRadius } from './fit-ring.ts'
import type { Icon } from './icons.ts'
import { groupAttrs, keyOf } from './named.ts'
import { type SliceGrouping, slicesLegend, type WithSlices, withSlices } from './others.ts'
import type { SliceLabelOptions } from './slice-labels.ts'

/** One slice of a pie or donut. */
export interface PieSlice {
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
  /** Extra classes on the slice group. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend). */
  hidden?: boolean
}

export interface PieOptions extends SliceGrouping {
  data: readonly PieSlice[]
  /** Hole size relative to the radius, `0…0.95`. Defaults to `0` (`0.62` for `donut`). */
  innerRadius?: number
  /** Gap between slices in pixels, drawn as surface. Defaults to `2`. */
  gap?: number
  /** Corner radius of the slices. Defaults to `0` (`4` for `donut`). */
  cornerRadius?: number
  /** Where the first slice starts, in degrees clockwise from 12 o'clock. Defaults to `0`. */
  startAngle?: number
  /** Format of the values (tooltip, table, donut total). */
  format?: NumberFormat
  /**
   * Text in the donut hole: the total by default; `false` hides it, or give
   * your own `value` / `label`.
   */
  center?: false | { value?: string; label?: string }
  /**
   * Largest diameter of the pie, in pixels: it stays centered in a larger
   * chart and still shrinks in a smaller one. By default it fills the chart.
   */
  maxSize?: number
  /** Extra space around the pie, in pixels. */
  padding?: InsetsInput
  /**
   * Name every slice beside the chart, with its share, joined to the slice
   * by a line: `true`, or `{ value: 'value' }` for the values and
   * `{ value: false }` for the names alone. The pie gets smaller to leave the
   * labels room; a chart too small for them goes without. Needs
   * `@tabler/charts/slice-labels` on the core.
   */
  labels?: boolean | SliceLabelOptions
}

/** The chart model of a pie: its options, with the slices as drawn (the rest grouped). */
export type PieModel = WithSlices<PieOptions>

interface Slice {
  data: PieSlice
  index: number
  value: number
  startAngle: number
  endAngle: number
}

/** Angles of the visible slices, clockwise from `startAngle`. */
function layoutSlices(
  model: PieModel,
  hidden: ReadonlySet<string>,
): { slices: Slice[]; total: number } {
  const visible = model.slices.filter((slice) => !hidden.has(keyOf(slice.data)))
  const total = visible.reduce((sum, slice) => sum + slice.value, 0)
  let angle = (model.startAngle ?? 0) * DEG
  const slices = visible.map((slice) => {
    const sweep = total > 0 ? (slice.value / total) * Math.PI * 2 : 0
    const out: Slice = { ...slice, startAngle: angle, endAngle: angle + sweep }
    angle += sweep
    return out
  })
  return { slices, total }
}

function renderPie(
  options: PieModel,
  ctx: RenderContext,
  defaults: { inner: number; corner: number },
) {
  const { width, height, locale } = ctx
  const gap = options.gap ?? 2
  const { slices, total } = layoutSlices(options, ctx.hidden)
  const drawn = slices.filter((slice) => slice.value > 0)
  const value = formatNumber(options.format, locale)
  const detail = formatDetail(options.format, locale)
  const share = getNumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const frame = innerRect(width, height, insets(options.padding, 0))
  const shown = options.labels === true ? 'share' : options.labels ? options.labels.value : false
  const labelled = options.labels
    ? feature('slice-labels')(
        drawn.map((slice) => ({
          key: keyOf(slice.data),
          index: slice.index,
          name: slice.data.name,
          value:
            shown === false
              ? ''
              : shown === 'value'
                ? value(slice.value)
                : share.format(slice.value / total),
          angle: (slice.startAngle + slice.endAngle) / 2,
          weight: slice.value,
        })),
        frame,
        ctx.fontSize,
      )
    : null
  const area = labelled?.area ?? frame
  const outer = Math.max(
    0,
    Math.min(maxRadius(options.maxSize), area.width / 2 - HALO, area.height / 2 - HALO),
  )
  const ratio = Math.min(0.95, Math.max(0, options.innerRadius ?? defaults.inner))
  const inner = outer * ratio
  const cornerRadius = options.cornerRadius ?? defaults.corner
  const cx = area.x + area.width / 2
  const cy = area.y + area.height / 2
  // A single slice is a full ring: no gap to cut.
  // Rings get a pad angle, which keeps a constant gap width along the whole
  // edge. In a full pie every slice meets at the center, so a pad angle would
  // widen into a wedge: the gap is a surface-colored stroke instead.
  const strokeGap = inner === 0 && drawn.length > 1 ? gap : 0
  const padAngle = inner > 0 && drawn.length > 1 ? padAngleForGap(gap, inner, outer) : 0

  const geometry = (slice: Slice, r0 = inner, r1 = outer) => ({
    innerRadius: r0,
    outerRadius: r1,
    startAngle: slice.startAngle,
    endAngle: slice.endAngle,
    padAngle,
    cornerRadius,
  })

  const hitFor = (slice: Slice, position: number): Hit => {
    const [x, y] = arcCentroid(geometry(slice))
    const item: HitItem = {
      name: slice.data.name,
      seriesIndex: slice.index,
      value: slice.value,
      text: `${detail(slice.value)} (${share.format(total > 0 ? slice.value / total : 0)})`,
      x: cx + x,
      y: cy + y,
    }
    if (slice.data.color) item.color = slice.data.color
    return {
      index: position,
      label: slice.data.name,
      title: '',
      x: cx + x,
      area: { x: cx - outer, y: cy - outer, width: outer * 2, height: outer * 2 },
      items: [item],
      seriesIndex: slice.index,
      // A thin halo just outside the slice.
      highlight: {
        kind: 'halo',
        d: arcPathStable({ ...geometry(slice, outer + 2, outer + 6), cornerRadius: 2 }),
        x: cx,
        y: cy,
      },
    }
  }

  const interaction: Interaction = {
    count: drawn.length,
    hitIndex: (position) => {
      const slice = drawn[position]
      return slice ? hitFor(slice, position) : null
    },
    hitTest(px, py) {
      const dx = px - cx
      const dy = py - cy
      const r = Math.hypot(dx, dy)
      if (r < inner - 2 || r > outer + HALO) return null
      const start = (options.startAngle ?? 0) * DEG
      const turn = Math.PI * 2
      // Clockwise angle from 12 o'clock, normalized into [start, start + turn).
      let angle = Math.atan2(dx, -dy)
      angle = start + ((((angle - start) % turn) + turn) % turn)
      const position = drawn.findIndex((s) => angle >= s.startAngle && angle < s.endAngle)
      return position === -1 ? null : hitFor(drawn[position] as Slice, position)
    },
  }

  const groups = slices.map((slice) =>
    h(
      'g',
      groupAttrs(slice.data, slice.index),
      // The path keeps its arc, so new data sweeps slices around the center
      // (see `sweep`). An empty slice keeps its path, a line with no area in
      // the gap between its neighbors, to grow from there.
      arcNode('tc-slice', geometry(slice)),
    ),
  )

  const center = options.center
  const showCenter = inner > 0 && center !== false
  const centerValue = showCenter ? (center?.value ?? value(total)) : ''
  const centerLabel = showCenter ? center?.label : undefined

  const content = [
    h(
      'g',
      { class: 'tc-pie', style: `transform:translate(${cx}px,${cy}px)` },
      total === 0 &&
        h('path', {
          class: 'tc-pie-track',
          d: arcPathStable({
            innerRadius: inner,
            outerRadius: outer,
            startAngle: 0,
            endAngle: Math.PI * 2,
          }),
        }),
      h(
        'g',
        {
          class: 'tc-pie-slices',
          style: strokeGap > 0 ? `--tc-pie-gap:${strokeGap}px` : undefined,
        },
        groups,
      ),
    ),
    labelled?.layer(cx, cy, outer),
    showCenter &&
      h(
        'g',
        { class: 'tc-pie-center', 'aria-hidden': 'true' },
        // The total counts up with the slices; a text of your own stays as it is.
        center?.value === undefined
          ? countNode(centerProps('tc-pie-value', cx, cy, centerLabel), total, value)
          : h('text', centerProps('tc-pie-value', cx, cy, centerLabel), centerValue),
        centerLabel &&
          h(
            'text',
            { class: 'tc-pie-label', x: cx, y: cy, dy: '1.6em', 'text-anchor': 'middle' },
            centerLabel,
          ),
      ),
  ]
  return { content, interaction }
}

function pieTable(options: PieModel, ctx: TableContext): DataTable {
  const { slices, total } = layoutSlices(options, ctx.hidden)
  const value = numberCell(options.format, ctx)
  const share = getNumberFormat(ctx.locale, { style: 'percent', maximumFractionDigits: 1 })
  return {
    columns: ['', 'Value', 'Share'],
    rows: slices.map((slice) => [
      slice.data.name,
      value(slice.value),
      share.format(total > 0 ? slice.value / total : 0),
    ]),
  }
}

function pieType(
  name: string,
  defaults: { inner: number; corner: number },
): ChartType<PieOptions, PieModel> {
  return {
    name,
    clean: cleanData(cleanItems),
    prepare: withSlices,
    render: (options, ctx): RenderResult => renderPie(options, ctx, defaults),
    sweep,
    legend: slicesLegend,
    table: pieTable,
    valueLabels: { marks: 'slice' },
  }
}

/**
 * Pie chart: parts of a whole as slices, in data order, clockwise from the top.
 *
 * ```ts
 * new Chart('#el', { type: pie, data: [{ name: 'Direct', value: 42 }, { name: 'Search', value: 31 }] })
 * ```
 */
export const pie: ChartType<PieOptions, PieModel> = pieType('pie', { inner: 0, corner: 0 })

/** Donut chart: a pie with a hole showing the total (or your own `center`). */
export const donut: ChartType<PieOptions, PieModel> = pieType('donut', { inner: 0.62, corner: 4 })
