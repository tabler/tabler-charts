import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, RenderResult, TableContext } from '../chart.ts'
import { formatDetail, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { type InsetsInput, innerRect, insets, round } from '../layout.ts'
import { type ClassValue, h } from '../vnode.ts'
import { numberCell } from './cell.ts'
import { cleanItems, finite, isRecord } from './clean.ts'
import type { Icon } from './icons.ts'
import { groupAttrs, keyOf, legendItems } from './named.ts'

/** One bar of a bullet chart: a measure on its track, and what it is compared with. */
export interface BulletBar {
  name: string
  /** The measure, drawn as the bar; clamped to `0…max`. */
  value: number
  /** A value to compare with (a goal, an average), drawn as a line across the track. */
  target?: number
  /** Value at the end of the track; overrides `BulletOptions.max`. */
  max?: number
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
  /** Extra classes on the bar group. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend). */
  hidden?: boolean
}

export interface BulletOptions {
  /** A single value, one bar, or several bars one under another. */
  data: number | BulletBar | readonly BulletBar[]
  /** Value at the end of the track. Defaults to `100`. */
  max?: number
  /** Thickness of the bars in pixels. Defaults to `8`. */
  thickness?: number
  /** Space between bars in pixels. Defaults to `12`. */
  gap?: number
  /** Corner radius of the bars. Defaults to half the thickness (round ends). */
  radius?: number
  /** Name of the targets in the tooltip and the table. Defaults to `'Target'`. */
  targetName?: string
  /** Format of the values (tooltip, table). */
  format?: NumberFormat
  /** Extra space around the bars, in pixels. */
  padding?: InsetsInput
}

/** How far the target line reaches beyond the bar, above and below. */
const OVER = 4

const barsOf = (data: BulletOptions['data']): BulletBar[] =>
  typeof data === 'number'
    ? [{ name: '', value: data }]
    : Array.isArray(data)
      ? (data as BulletBar[])
      : [data as BulletBar]

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)

function renderBullet(options: BulletOptions, ctx: RenderContext): RenderResult {
  const { width, height, locale, rtl } = ctx
  const area = innerRect(width, height, insets(options.padding, 0))
  const gap = Math.max(0, options.gap ?? 12)
  const bars = barsOf(options.data)
    .map((data, index) => ({ data, index, max: data.max ?? options.max ?? 100 }))
    .filter((bar) => !ctx.hidden.has(keyOf(bar.data)))
  const n = bars.length
  const row = n ? (area.height - gap * (n - 1)) / n : 0
  const thickness = Math.max(0, Math.min(options.thickness ?? 8, row - OVER * 2))
  const radius = Math.min(options.radius ?? thickness / 2, thickness / 2)
  /** Pixels along the track; right to left, the bars grow from the right. */
  const at = (value: number, max: number) => {
    const x = max > 0 ? (clamp(value, max) / max) * area.width : 0
    return rtl ? area.x + area.width - x : area.x + x
  }
  const format = formatDetail(options.format, locale)
  const targetName = options.targetName ?? 'Target'

  const placed = bars.map((bar, position) => {
    const cy = area.y + position * (row + gap) + row / 2
    const end = at(bar.data.value, bar.max)
    const start = at(0, bar.max)
    const { target } = bar.data
    return {
      ...bar,
      cy,
      box: {
        x: Math.min(start, end),
        y: cy - thickness / 2,
        width: Math.abs(end - start),
        height: thickness,
      },
      target: target == null ? null : at(target, bar.max),
    }
  })

  const hitFor = (position: number): Hit => {
    const bar = placed[position] as (typeof placed)[number]
    const { data, box, cy } = bar
    const item: HitItem = {
      name: data.name,
      seriesIndex: bar.index,
      value: data.value,
      text: format(data.value),
      x: rtl ? box.x : box.x + box.width,
      y: cy,
      box,
    }
    if (data.color) item.color = data.color
    const items = [item]
    if (bar.target !== null && data.target != null) {
      items.push({
        name: targetName,
        seriesIndex: bar.index,
        color: 'var(--tc-text-color)',
        value: data.target,
        text: format(data.target),
        x: bar.target,
        y: cy,
      })
    }
    const top = cy - thickness / 2 - 2
    const n = round
    return {
      index: position,
      label: data.name,
      title: data.name,
      x: item.x,
      area,
      items,
      seriesIndex: bar.index,
      // A ring around the whole track.
      highlight: {
        kind: 'halo',
        d: `M${n(area.x - 2)},${n(top)}h${n(area.width + 4)}v${n(thickness + 4)}h${n(-area.width - 4)}Z`,
      },
    }
  }

  const interaction: Interaction = {
    count: n,
    hitIndex: (position) => (placed[position] ? hitFor(position) : null),
    hitTest(px, py) {
      if (px < area.x - OVER || px > area.x + area.width + OVER) return null
      const position = placed.findIndex((bar) => Math.abs(py - bar.cy) <= row / 2 + gap / 2)
      return position < 0 ? null : hitFor(position)
    },
  }

  const content = h(
    'g',
    { class: 'tc-bullet' },
    placed.map((bar) => {
      const { box, cy } = bar
      const rect = (cls: string, x: number, w: number) =>
        h('rect', {
          class: cls,
          x: round(x),
          y: round(box.y),
          width: round(w),
          height: round(thickness),
          rx: round(Math.min(radius, w / 2)),
        })
      return h(
        'g',
        groupAttrs(bar.data, bar.index),
        rect('tc-bullet-track', area.x, area.width),
        box.width > 0 && rect('tc-bullet-bar', box.x, box.width),
        bar.target !== null &&
          h('line', {
            class: 'tc-bullet-target',
            x1: round(bar.target),
            x2: round(bar.target),
            y1: round(cy - thickness / 2 - OVER),
            y2: round(cy + thickness / 2 + OVER),
          }),
      )
    }),
  )
  return { content, interaction }
}

function bulletTable(options: BulletOptions, ctx: TableContext): DataTable {
  const format = numberCell(options.format, ctx)
  return {
    columns: ['', 'Value', options.targetName ?? 'Target'],
    rows: barsOf(options.data)
      .filter((bar) => !ctx.hidden.has(keyOf(bar)))
      .map((bar) => [bar.name, format(bar.value), bar.target == null ? '' : format(bar.target)]),
  }
}

/**
 * Bullet chart: a measure as a bar on its track, with a line across it for
 * what it is compared with (a goal, last year, the average). One bar is a
 * strip for a table cell or a stat tile; several stack one under another.
 * The chart is as tall as its bars unless `height` or `aspectRatio` is set.
 *
 * ```ts
 * new Chart('#el', {
 *   type: bullet,
 *   data: { name: 'Ease of use', value: 88, target: 62 },
 * })
 * ```
 */
export const bullet: ChartType<BulletOptions> = {
  name: 'bullet',
  clean: (options) => {
    const raw = options.data as unknown
    const data = cleanItems(
      typeof raw === 'number' ? [{ name: '', value: raw }] : isRecord(raw) ? [raw] : raw,
    ) as BulletBar[]
    // Targets that are not finite numbers are left out.
    const bars = data.map((bar) => ({ ...bar, target: finite(bar.target) ?? undefined }))
    return { ...options, data: bars }
  },
  render: renderBullet,
  height: ({ data, thickness, gap }) => {
    const rows = Math.max(1, barsOf(data).length)
    return rows * ((finite(thickness) ?? 8) + OVER * 2) + (rows - 1) * (finite(gap) ?? 12)
  },
  legend: (options) => legendItems(barsOf(options.data)),
  table: bulletTable,
}
