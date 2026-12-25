/**
 * End labels: each line named at its end, with its last value, in a column
 * past the edge of the plot. Labels of lines that end close together are
 * moved apart, and a thin line in the series color joins a moved label to
 * its point, so a chart reads without its legend.
 */
import type { RenderContext } from '../chart.ts'
import { feature } from '../features.ts'
import { formatDetail, formatNumber, type NumberFormat } from '../format.ts'
import { estimateTextWidth, inSight, insets, LINE_HEIGHT, type Rect, round } from '../layout.ts'
import type { Point } from '../shapes/path.ts'
import { type ClassValue, h, type VNode } from '../vnode.ts'
import { type CartesianOptions, plottable, seriesAxes, seriesKey } from './cartesian.ts'
import type { Icon } from './icons.ts'

export interface EndLabelOptions {
  /** Format of the values. Defaults to the format of the series' value axis. */
  format?: NumberFormat
  /** Write the last value after the name. Defaults to `true`. */
  value?: boolean
  /**
   * Write how much the series changed, as a percentage with an arrow
   * (`▲ 12%`, in `--tc-up-color`, or `▼ 3%`, in `--tc-negative-color`):
   * `true` from its first value to its last, `'previous'` from the value
   * before the last. Left out when that value is zero. Defaults to `false`.
   */
  change?: boolean | 'previous'
}

/** The text of one label: the series (by index), its name and its last value. */
export interface EndLabelText {
  index: number
  key: string
  name: string
  value: string
  /** The change (`change` option): its text and whether it is up, down or flat. */
  change?: { text: string; direction: 'up' | 'down' | 'flat' }
  /** The series' own color, if it has one. */
  color?: string | undefined
  /** Drawn before the name. */
  icon?: Icon
  /** Extra classes on the label. */
  class?: ClassValue
}

/** A label with its place: the point its line ends at, and how far down it is written. */
export interface PlacedEndLabel extends EndLabelText {
  point: readonly [number, number]
  y: number
}

/** Format of the change: a share with at most one decimal. */
const CHANGE = { style: 'percent', maximumFractionDigits: 1 } as const

/** Space between a point and its label (the joining line runs through it), and between name and value. */
const LEAD = 14
const GAP = 6

/** The labels of a chart: one per visible series that has a value. */
function endLabelTexts(
  options: CartesianOptions & { endLabels?: boolean | EndLabelOptions },
  ctx: RenderContext,
): EndLabelText[] {
  const own: EndLabelOptions = typeof options.endLabels === 'object' ? options.endLabels : {}
  const axisOf = seriesAxes(options)
  const percent = own.change ? formatNumber(CHANGE, ctx.locale) : null
  return options.data.series.flatMap((series, index) => {
    const { axis } = axisOf(series)
    const values = series.values.filter((v): v is number => plottable(v, axis))
    const last = values[values.length - 1]
    if (last == null || ctx.hidden.has(seriesKey(series))) return []
    const format = own.format
      ? formatNumber(own.format, ctx.locale)
      : formatDetail(axis.format, ctx.locale)
    const text: EndLabelText = {
      index,
      key: seriesKey(series),
      name: series.name,
      value: own.value === false ? '' : format(last),
      color: series.color,
    }
    if (series.icon) text.icon = series.icon
    const base = own.change === 'previous' ? values[values.length - 2] : values[0]
    if (percent && values.length > 1 && base) {
      const share = percent(Math.abs((last - base) / base))
      // A change that rounds to nothing is flat, whatever its sign.
      const direction = share === percent(0) ? 'flat' : last > base ? 'up' : 'down'
      const arrow = direction === 'up' ? '▲ ' : direction === 'down' ? '▼ ' : ''
      text.change = { text: arrow + share, direction }
    }
    return text
  })
}

const width = (label: EndLabelText, fontSize: number): number => {
  // The value is set in a heavier weight: a little wider than estimated.
  const bold = (text: string | undefined) =>
    text ? GAP + estimateTextWidth(text, fontSize) * 1.06 : 0
  return estimateTextWidth(label.name, fontSize) + bold(label.value) + bold(label.change?.text)
}

/** Room the widest icon takes: all names start after it, so they stay in one column. */
const iconColumn = (labels: readonly EndLabelText[], fontSize: number): number =>
  Math.max(
    0,
    ...labels.map((label) => (label.icon ? feature('icons').room(label.icon, fontSize) : 0)),
  )

/** Width the labels need beside the plot, in pixels (0 without labels). */
export const endLabelRoom = (labels: readonly EndLabelText[], fontSize: number): number =>
  labels.length
    ? Math.ceil(
        LEAD +
          iconColumn(labels, fontSize) +
          Math.max(...labels.map((label) => width(label, fontSize))),
      )
    : 0

/**
 * The icon of a name that starts `room` past `at`, in a group that moves with
 * the name: on the side of the name its line ends at.
 */
export function labelIcon(
  icon: Icon | undefined,
  at: number,
  y: number,
  left: boolean,
  room: number,
  fontSize: number,
): VNode | null {
  const mark = icon && feature('icons').mark(icon, { room, fontSize, left })
  if (!mark) return null
  const style = `transform:translate(${round(at)}px,${round(y)}px)`
  return h('g', { class: 'tc-end-label-icon', style }, mark)
}

/** The labels that have a point, from top to bottom, moved apart so that none overlap. */
export function placeEndLabels(
  labels: readonly (EndLabelText & { point: readonly [number, number] | null })[],
  area: Rect,
  fontSize: number,
): PlacedEndLabel[] {
  const step = Math.ceil(fontSize * LINE_HEIGHT)
  const placed = labels
    .flatMap((label) => (label.point ? { ...label, point: label.point } : []))
    .sort((a, b) => a.point[1] - b.point[1])
    .map((label) => {
      // A line that ends past the axis is named where it left the plot.
      const y = inSight(label.point[1], area.y, area.y + area.height).at
      return { ...label, point: [label.point[0], y] as const, y }
    })
  // Top to bottom, each a line below the one before; then back up from the bottom of the plot.
  let floor = area.y
  for (const label of placed) {
    label.y = Math.max(label.y, floor)
    floor = label.y + step
  }
  let ceiling = Math.max(area.y + area.height, (placed[0]?.y ?? 0) + (placed.length - 1) * step)
  for (const label of placed.slice().reverse()) {
    label.y = Math.min(label.y, ceiling)
    ceiling = label.y - step
  }
  return placed
}

/**
 * The labels layer: every label beside the `point` its line ends at, on the
 * left of the plot when the lines run that way (`left`). `overhang` is what
 * the marks take beyond the plot's edge.
 */
export function endLabelLayer(
  placed: readonly PlacedEndLabel[],
  area: Rect,
  left: boolean,
  fontSize: number,
  overhang: number,
  key = 'end-labels',
): VNode | null {
  if (!placed.length) return null
  const sign = left ? -1 : 1
  const edge = left ? area.x - overhang : area.x + area.width + overhang
  const at = edge + sign * LEAD
  const room = iconColumn(placed, fontSize)
  return h(
    'g',
    { key, class: 'tc-end-labels', 'aria-hidden': 'true' },
    placed.map((label) => {
      const [px, py] = label.point
      const moved = Math.abs(label.y - py) > 1
      // The change is written outermost: after the value, or before it on the left.
      const change = label.change && [
        ['tc-end-label-change', `tc-end-label-${label.change.direction}`],
        label.change.text,
      ]
      return h(
        'g',
        {
          key: label.key,
          class: ['tc-end-label', 'tc-series', `tc-series-${label.index + 1}`, label.class],
          // A map, so values from data cannot inject CSS (see normalizeStyle).
          style: { '--tc-series-color': label.color },
        },
        // From past the point's dot to just before the text.
        moved &&
          h('path', {
            class: 'tc-end-label-line',
            d: `M${round(px + sign * (overhang + 2))},${round(py)}L${round(at - sign * 3)},${round(label.y)}`,
          }),
        labelIcon(label.icon, at, label.y, left, room, fontSize),
        h(
          'text',
          {
            class: 'tc-end-label-text',
            style: `transform:translate(${round(at + sign * room)}px,${round(label.y)}px)`,
            'text-anchor': left ? 'end' : 'start',
            dy: '0.35em',
          },
          left
            ? [
                change && h('tspan', { class: change[0] }, change[1]),
                label.value &&
                  h(
                    'tspan',
                    { class: 'tc-end-label-value', dx: change ? GAP : undefined },
                    label.value,
                  ),
                label.name &&
                  h('tspan', { dx: label.value || change ? GAP : undefined }, label.name),
              ]
            : [
                label.name,
                label.value &&
                  h(
                    'tspan',
                    { class: 'tc-end-label-value', dx: label.name ? GAP : undefined },
                    label.value,
                  ),
                change && h('tspan', { class: change[0], dx: GAP }, change[1]),
              ],
        ),
      )
    }),
  )
}

type Options = CartesianOptions & { endLabels?: boolean | EndLabelOptions }

/**
 * The end labels of a line chart: its `options` with room for the labels
 * beside the plot (on the side the lines end at), and the `layer` that
 * draws them once the points of every series (`null` for gaps) and the plot
 * area are known. `overhang` is what the marks take beyond the plot's edge.
 */
export function endLabels<O extends Options>(
  options: O,
  ctx: RenderContext,
  overhang: number,
): { options: O; layer: (points: readonly (readonly Point[])[], area: Rect) => VNode | null } {
  const texts = endLabelTexts(options, ctx)
  const left = options.x?.reverse ?? ctx.rtl === true
  const side = left ? 'left' : 'right'
  const pad = insets(options.padding)
  return {
    options: {
      ...options,
      padding: { ...pad, [side]: pad[side] + endLabelRoom(texts, ctx.fontSize) },
    },
    layer: (points, area) =>
      endLabelLayer(
        placeEndLabels(
          texts.map((label) => ({
            ...label,
            point: (points[label.index] ?? []).filter((p) => p != null).pop() ?? null,
          })),
          area,
          ctx.fontSize,
        ),
        area,
        left,
        ctx.fontSize,
        overhang,
      ),
  }
}
