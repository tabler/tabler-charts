/**
 * Value labels: the value written on each mark, for charts read at a
 * glance. They are worked out from the chart's interaction, so every type
 * gets them the same way: bars at their end (inside when there is no room
 * outside), stacked segments and heatmap cells in their middle, lines and
 * points above their point (the last one by default), slices in their
 * middle with their share. A label that does not fit its mark or the plot,
 * or that would cover another one, is left out: labels never overlap. One
 * that would cover a mark of another series is left out too, unless
 * `overMarks` lets the labels of points lie over the bars they cross.
 */
import { type ChartConfig, chartModel, colorsOf, type RenderContext } from '../chart.ts'
import type { PostStep } from '../features.ts'
import { formatDetail, formatNumber, getNumberFormat, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { estimateTextWidth, type Rect, round } from '../layout.ts'
import { h, type VNode } from '../vnode.ts'

export interface ValueLabelOptions {
  /** Format of the values. Defaults to the value axis format (slices: their share in percent). */
  format?: NumberFormat
  /** Which points of lines, areas and scatters get a label. Defaults to `'last'`. */
  points?: 'last' | 'all'
  /**
   * Let the label of a point lie over a bar or a cell when it has no free
   * place (a line over bars): every point keeps its label. Labels still
   * never cover each other. Defaults to `false`.
   */
  overMarks?: boolean
  /** Each value in a pill filled with its series' color, like the current value at the end of a line. */
  badge?: boolean
}

/** Space between a mark and its label, and around labels. */
const GAP = 4

interface Placed {
  key: string
  series: number
  entry: string | undefined
  color: string | undefined
  text: string
  x: number
  y: number
  width: number
  inside: boolean
  box: Rect
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const contains = (outer: Rect, inner: Rect): boolean =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1

/** The `valueLabels` of each series: `true`, `false`, or anything else for the chart's. */
const own = (config: ChartConfig<object>): unknown[] => {
  const series = (config as { data?: { series?: unknown } }).data?.series
  return Array.isArray(series) ? series.map((s) => s?.valueLabels) : []
}

/** Whether a chart has labels: on the chart, or on one of its series. */
const wanted = (config: ChartConfig<object>): boolean =>
  !!config.valueLabels || own(config).includes(true)

/** The value a label writes on the mark of an item, if any. */
const markedOf = ({ marked, value }: HitItem): number | null =>
  marked === undefined ? value : marked

/**
 * The way a bar grows on the screen, along x or y: 1 is right or down. It is
 * read from the bar itself, whose anchor is its data end. A bar with no length
 * has no such end: its sign tells.
 */
function growth({ x, y, value }: HitItem, box: Rect, horizontal: boolean, rtl?: boolean): number {
  const past = horizontal ? x - box.x - box.width / 2 : (y as number) - box.y - box.height / 2
  if (Math.abs(past) > 0.01) return Math.sign(past)
  return (value ?? 0) < 0 === (horizontal && !rtl) ? -1 : 1
}

/** The labels layer of a chart, or `null` when nothing gets one. */
export function valueLabels(
  config: ChartConfig<object>,
  interaction: Interaction,
  ctx: RenderContext,
): VNode | null {
  const option = config.valueLabels
  const options: ValueLabelOptions = typeof option === 'object' ? option : {}
  const { fontSize, locale } = ctx
  // What the chart type says about its marks (slices, cells) and its number format.
  const spec = config.type.valueLabels
  const model = chartModel(config) as never
  if (spec?.own?.(model)) return null
  const pie = spec?.marks === 'slice'
  const cell = spec?.marks === 'cell'
  // Colors that show a value are not those of the series: a badge leaves them.
  const scaled = colorsOf(config) === 'value' || !!spec?.scaled?.(model)
  // (`spec.format`: as the tooltip writes it, or shorter where that does not fit.)
  const formats = options.format
    ? [formatNumber(options.format, locale)]
    : pie
      ? [
          (v: number) =>
            getNumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(v),
        ]
      : spec?.format
        ? [formatDetail, formatNumber].map((write) => write(spec.format?.(model), locale))
        : undefined
  // Numbers have no descenders: one em is their height, with room to spare.
  // A badge adds room around them.
  const badge = !!options.badge
  const height = fontSize * (badge ? 1.6 : 1)
  const inset = badge ? fontSize * 0.5 : 0

  // Candidates in order of priority: every hit's items, and for points only the
  // last one of each series unless all are asked for.
  // A series' own `valueLabels` wins over the chart's.
  const series = own(config)
  const isLabelled = (index: number): boolean => {
    const on = series[index]
    return typeof on === 'boolean' ? on : !!option
  }
  // Points of a line stand close together; slices and cells each get their label.
  const lastOnly = (item: HitItem) => !pie && !cell && !item.box && options.points !== 'all'
  const items: [string, HitItem, Hit][] = []
  // Marks a label must not cover: every bar and cell but its own, labelled or not.
  const marks: Rect[] = []
  const last = new Map<number, number>()
  let total = 0
  for (let i = 0; i < interaction.count; i++) {
    const hit = interaction.hitIndex(i)
    for (const item of hit?.items ?? []) {
      const value = markedOf(item)
      if (value === null || item.y === null || !hit) continue
      total += Math.abs(value)
      if (item.box) marks.push(item.box)
      if (!isLabelled(item.seriesIndex)) continue
      if (lastOnly(item)) last.set(item.seriesIndex, items.length)
      items.push([`${i}-${item.seriesIndex}`, item, hit])
    }
  }

  const placed: Placed[] = []
  /** Write a value in a format; `false` when there is no room for it. */
  const place = (
    [key, item, hit]: [string, HitItem, Hit],
    n: number,
    format?: (value: number) => string,
  ): boolean => {
    const { area } = hit
    if (lastOnly(item) && last.get(item.seriesIndex) !== n) return true
    const { box, outside } = item
    // Nothing to label: the point, or all of the bar, is past the axis.
    if (outside && !(box?.width && box.height)) return true
    const value = markedOf(item) as number
    const share = value / (total || 1)
    const text = format ? format(pie ? share : value) : item.text
    const width = estimateTextWidth(text, fontSize) + 2 * inset
    // Nor is the color of what stands beside a series' mark (the target of a bullet).
    const main = hit.items.find((other) => other.seriesIndex === item.seriesIndex) === item
    const color = scaled || !main ? undefined : item.color
    const at = (x: number, y: number, inside: boolean): Placed => {
      // A point's label at the plot's edge (the last point) moves in.
      if (!item.box && !pie) {
        x = Math.max(area.x + width / 2 + 2, Math.min(x, area.x + area.width - width / 2 - 2))
      }
      return {
        key,
        series: item.seriesIndex,
        entry: item.entry,
        color,
        text,
        x,
        y,
        width,
        inside,
        box: { x: x - width / 2 - 2, y: y - height / 2, width: width + 4, height },
      }
    }
    const y = item.y as number
    const candidates: Placed[] = []
    if (pie) {
      candidates.push(at(item.x, y, true))
    } else if (box) {
      const horizontal = hit.axis === 'y'
      if (!item.stacked && !cell) {
        // Beyond the bar's end, then just inside it.
        const reach =
          growth(item, box, horizontal, ctx.rtl) * ((horizontal ? width : height) / 2 + GAP)
        const along = y + reach
        // A bar cut at the edge of the plot goes on there: its label stays inside.
        if (!outside) {
          candidates.push(
            horizontal ? at(item.x + reach, y, false) : at(item.x, along, false),
            // A label wider than its bar may lean off a taller neighbour.
            ...(horizontal
              ? []
              : [
                  at(box.x + width / 2 - 3, along, false),
                  at(box.x + box.width - width / 2 + 3, along, false),
                ]),
          )
        }
        candidates.push(horizontal ? at(item.x - reach, y, true) : at(item.x, y - reach, true))
      } else {
        candidates.push(at(box.x + box.width / 2, box.y + box.height / 2, true))
      }
    } else if (cell) {
      candidates.push(at(item.x, y, false))
    } else {
      // Above the point, below it, or beside it (the end of a line, at the plot's edge).
      const side = width / 2 + GAP + 4
      candidates.push(
        at(item.x, y - height / 2 - GAP - 2, false),
        at(item.x, y + height / 2 + GAP + 2, false),
        at(item.x - side, y, false),
        at(item.x + side, y, false),
      )
    }
    // Labels may rise into the margin above the plot, not over the axes.
    const room = { ...area, y: 0, height: area.y + area.height }
    // Glyphs leave a little room at their sides (`slim`): a label may brush a neighbour.
    const slim = (p: Placed): Rect => ({ ...p.box, x: p.box.x + 5, width: p.box.width - 10 })
    const fits = (p: Placed, over = false) =>
      contains(pie ? area : room, p.box) &&
      (!p.inside || !box || contains(box, p.box)) &&
      (!pie || sliceFits(item, area, share, p.box)) &&
      !placed.some((other) => overlaps(other.box, p.box)) &&
      (over || !marks.some((mark) => mark !== box && overlaps(mark, slim(p))))
    // A free place first; with `overMarks`, a point's label may then lie over a bar.
    const spot =
      candidates.find((p) => fits(p)) ??
      (options.overMarks && !box && !pie ? candidates.find((p) => fits(p, true)) : undefined)
    if (spot) placed.push(spot)
    return !!spot
  }
  items.forEach((entry, n) => {
    ;(formats ?? [undefined]).some((format) => place(entry, n, format))
  })

  if (!placed.length) return null
  return h(
    'g',
    { key: 'value-labels', class: 'tc-value-labels', 'aria-hidden': 'true' },
    placed.map((p) => {
      const series = ['tc-series', `tc-series-${p.series + 1}`]
      // A map, so a color from data cannot inject CSS (see normalizeStyle).
      const style = {
        transform: `translate(${round(p.x)}px,${round(p.y)}px)`,
        '--tc-series-color': p.color,
      }
      const text = (attrs: object) =>
        h('text', { ...attrs, 'text-anchor': 'middle', dy: '0.35em' }, p.text)
      return badge
        ? h(
            'g',
            { key: p.key, class: ['tc-value-badge', ...series], style, 'data-entry': p.entry },
            h('rect', {
              class: 'tc-value-badge-box',
              x: round(-p.width / 2),
              y: round(-height / 2),
              width: round(p.width),
              height: round(height),
              rx: round(height / 2),
            }),
            text({ class: 'tc-value-badge-text' }),
          )
        : text({
            key: p.key,
            class: ['tc-value-label', ...series, p.inside && 'tc-value-label-inside'],
            style,
            'data-entry': p.entry,
          })
    }),
  )
}

/**
 * Whether a label fits its slice: it sits at the slice's centroid, where the
 * slice is about its share of the circle wide and twice the distance to the
 * outer edge deep.
 */
function sliceFits(item: HitItem, area: Rect, share: number, label: Rect): boolean {
  const outer = area.width / 2
  const radius = Math.hypot(item.x - area.x - outer, (item.y as number) - area.y - outer)
  const depth = 2 * (outer - radius)
  return label.width <= share * 2 * Math.PI * radius && label.height <= depth
}

/** The step that adds the labels over the content of charts with `valueLabels`. */
export const labelsStep: PostStep = (config, content, interaction, ctx) =>
  interaction && wanted(config) ? [content, valueLabels(config, interaction, ctx)] : content
