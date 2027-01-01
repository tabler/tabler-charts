import type { ChartType } from '../chart.ts'
import { type BarDirection, barFadeMasks } from '../components/fade.ts'
import { feature, features } from '../features.ts'
import { round } from '../layout.ts'
import { barPath, hbarPath } from '../shapes/bar.ts'
import type { Curve, Point } from '../shapes/path.ts'
import { h } from '../vnode.ts'
import {
  type CartesianLayoutOptions,
  type CartesianOptions,
  cartesianLayout,
  categoryInteraction,
  labelKey,
  plottable,
  resolveLabels,
  type Series,
  seriesAttrs,
  seriesAxes,
  seriesKey,
  seriesLegend,
  seriesScale,
  seriesTable,
  staggerStyle,
  windowed,
} from './cartesian.ts'
import { cleanData, cleanSeries } from './clean.ts'
import { horizontalLayout } from './horizontal.ts'
import { type Segment, type StackMode, stackBounds, stackSeries } from './stack.ts'

export interface BarOptions extends CartesianOptions {
  /** Corner radius of the data end of each bar (or stack). Defaults to `4`. */
  radius?: number
  /** Maximum bar thickness in pixels; leftover band space stays empty. Defaults to `24`. */
  maxBarWidth?: number
  /** Gap between bars of a group, or between stacked segments, in pixels. Defaults to `2`. */
  gap?: number
  /** Share of each category left empty between groups, `0…1`. Defaults to `0.5`. */
  groupPadding?: number
  /**
   * Stack series in one bar per category instead of side by side; `'percent'`
   * shows each category as 100%. Negative values stack down from zero.
   */
  stacked?: StackMode
  /**
   * `'horizontal'` lays categories out along y with bars growing right
   * (left for negative values). The `x` / `y` options keep describing the
   * category / value axis. Defaults to `'vertical'`.
   */
  orientation?: 'vertical' | 'horizontal'
  /** Interpolation of series drawn as lines (`series.type`). Defaults to `'monotone'`. */
  curve?: Curve
  /**
   * Bar fill: one flat color, or a gradient that keeps the series color at
   * the data end and fades toward the base (strength set by
   * `--tc-bar-gradient-start` / `--tc-bar-gradient-end`). Defaults to `'solid'`.
   */
  fill?: 'solid' | 'gradient'
  /**
   * Draw a track behind every bar, across the whole value axis, so each bar
   * reads as a share of the plot (colored by `--tc-bar-track-color`). Defaults to `false`.
   */
  track?: boolean
}

/**
 * Entrance of a stacked segment: the clip that uncovers it, in
 * `--tc-clip-from` / `--tc-clip-to`. The edge of the clip runs from zero to
 * the end of the whole stack in every segment, so they show one after another
 * and the stack grows as one bar. `end` and `total` are the distances of the
 * segment's data end and the stack's end from zero, in pixels; `side` is the
 * one it grows to (top, right, bottom, left: `0…3`).
 */
function stackEntrance(side: number, end: number, total: number) {
  const clip = (inset: number) =>
    `inset(${'0 '.repeat(side)}${round(inset)}px${' 0'.repeat(3 - side)})`
  return { '--tc-clip-from': clip(end), '--tc-clip-to': clip(end - total) }
}

/**
 * Bar chart: vertical bars per category, grouped side by side or stacked,
 * growing from zero (negative values grow down).
 *
 * ```ts
 * new Chart('#el', {
 *   type: bar,
 *   data: { labels: ['Q1', 'Q2'], series: [{ name: '2025', values: [3, 5] }] },
 *   stacked: true,
 * })
 * ```
 */
export const bar: ChartType<BarOptions> = {
  name: 'bar',
  clean: cleanData(cleanSeries),
  prepare: windowed,
  windowed: true,
  render(options, ctx) {
    const {
      radius = 4,
      maxBarWidth = 24,
      gap = 2,
      groupPadding = 0.5,
      stacked = false,
      orientation = 'vertical',
      curve = 'monotone',
      fill = 'solid',
    } = options
    const gradient = fill === 'gradient'
    const fadeId = `${ctx.id}-bar-fade`
    const horizontal = orientation === 'horizontal'
    const { series } = options.data
    const count = resolveLabels(options.data).length
    // Series drawn as lines sit on top of the bars and stay out of the stacks.
    const isLine = (index: number) => (series[index]?.type ?? 'bar') !== 'bar'
    const lineKeys = series.filter((_, index) => isLine(index)).map(seriesKey)
    // The drawing of lines comes with the line module, so plain bar charts do not ship it.
    const line = lineKeys.length ? feature('line') : null
    const axisOf = seriesAxes(options)
    const onY2 = (index: number) => axisOf(series[index]).second
    // Bars on the second axis stand beside the stack, in a column of their own.
    const apart = series.filter((_, index) => isLine(index) || onY2(index)).map(seriesKey)
    const stackHidden = apart.length ? new Set([...ctx.hidden, ...apart]) : ctx.hidden
    const stackOf = (hidden: ReadonlySet<string>) =>
      stackSeries(series, count, { percent: stacked === 'percent', hidden })
    const stacks = stacked ? stackOf(stackHidden) : null
    /** Values the first axis spans: the stacks, and the lines over them that show. */
    const spanned = (of: Parameters<typeof stackBounds>[0], hidden?: ReadonlySet<string>) => [
      ...stackBounds(of),
      ...series.flatMap((s, index) =>
        isLine(index) && !onY2(index) && !hidden?.has(seriesKey(s)) ? s.values : [],
      ),
    ]
    const inStack = (index: number) => !!stacks && !isLine(index) && !onY2(index)

    const layoutOptions: CartesianLayoutOptions = {
      scale: 'band',
      zero: true,
      paddingInner: groupPadding,
      paddingOuter: groupPadding / 2,
      // Bars and areas on the second axis grow from zero too, lines need not.
      zero2: series.some((s, index) => onY2(index) && s.type !== 'line'),
      ...(stacks
        ? { values: spanned(stacks, ctx.hidden), allValues: () => spanned(stackOf(new Set(apart))) }
        : {}),
      ...(stacked === 'percent' ? { tickFormat: { style: 'percent' } } : {}),
    }
    const layout = horizontal
      ? horizontalLayout(options, ctx, layoutOptions)
      : cartesianLayout(options, ctx, layoutOptions)
    const { x, labels } = layout
    const scaleOf = (index: number) => seriesScale(layout, series[index])

    // The column of each bar series in its group: a stack takes one column
    // for all its series. Hidden series keep their color slot but give up their place.
    const slots = new Map<number, number>()
    let used = 0
    let stackColumn = -1
    series.forEach((s, index) => {
      if (ctx.hidden.has(seriesKey(s)) || isLine(index)) return
      if (!inStack(index)) slots.set(index, used++)
      else {
        if (stackColumn < 0) stackColumn = used++
        slots.set(index, stackColumn)
      }
    })
    const order = [...slots.keys()]
    const columns = Math.max(1, used)

    const barWidth = Math.max(
      0,
      Math.min(maxBarWidth, (x.bandwidth - gap * (columns - 1)) / columns),
    )
    const groupWidth = barWidth * columns + gap * (columns - 1)
    const offset = (x.bandwidth - groupWidth) / 2
    // Grouped bars follow the categories: from the right when those are reversed.
    const slotAt = (slot: number) => (x.range[1] < x.range[0] ? columns - 1 - slot : slot)
    const barLeft = (seriesIndex: number, i: number) =>
      x.at(i) + offset + slotAt(slots.get(seriesIndex) ?? 0) * (barWidth + gap)

    /** Data extent of a bar: from zero to the value, or its stacked segment. */
    const segment = (seriesIndex: number, i: number): Segment | null => {
      if (inStack(seriesIndex)) return stacks?.[seriesIndex]?.[i] ?? null
      const s = series[seriesIndex]
      const v = s?.values[i]
      return plottable(v, axisOf(s).axis) ? { y0: 0, y1: v } : null
    }

    // In a stack only the outermost segment of each sign gets rounded.
    const outer = labels.map((_, i) => {
      let up = -1
      let down = -1
      for (const index of order) {
        if (!inStack(index)) continue
        const seg = segment(index, i)
        if (!seg) continue
        if (seg.y1 > seg.y0) up = index
        else if (seg.y1 < seg.y0) down = index
      }
      return { up, down }
    })

    const interaction = categoryInteraction(
      layout,
      options,
      ctx,
      (seriesIndex, i, v) => {
        const y = scaleOf(seriesIndex)
        if (isLine(seriesIndex)) {
          const across = x.at(i) + x.bandwidth / 2
          const color = line?.belowColor(series[seriesIndex] as Series, v)
          return { ...(horizontal ? { x: y(v), y: across } : { x: across, y: y(v) }), color }
        }
        const left = barLeft(seriesIndex, i)
        const seg = segment(seriesIndex, i)
        const end = y(seg?.y1 ?? 0)
        const base = y(seg?.y0 ?? 0)
        // The bar's box, for value labels inside it.
        const lo = Math.min(end, base)
        const length = Math.abs(end - base)
        const mark = horizontal
          ? {
              x: end,
              y: left + barWidth / 2,
              box: { x: lo, y: left, width: length, height: barWidth },
            }
          : {
              x: left + barWidth / 2,
              y: end,
              box: { x: left, y: lo, width: barWidth, height: length },
            }
        return inStack(seriesIndex) ? { ...mark, stacked: true } : mark
      },
      (px, py, i) => {
        // Pointer position across the categories and along the values.
        const across = horizontal ? py : px
        const along = horizontal ? px : py
        // The column under the pointer, gaps included, so thin bars are easy to hit.
        const column = slotAt(
          Math.floor((across - (x.at(i) + offset) + gap / 2) / (barWidth + gap)),
        )
        if (column === stackColumn) {
          // The segment under the pointer, within the stack (gaps included).
          return order.find((index) => {
            if (!inStack(index)) return false
            const seg = segment(index, i)
            if (!seg) return false
            const y = scaleOf(index)
            const a = y(seg.y0)
            const b = y(seg.y1)
            return along >= Math.min(a, b) - gap / 2 && along <= Math.max(a, b) + gap / 2
          })
        }
        const seriesIndex = order.find((index) => slots.get(index) === column)
        return seriesIndex !== undefined && segment(seriesIndex, i) ? seriesIndex : undefined
      },
    )

    // One track per column of each category (a stack shares one), end to end.
    const tracks =
      options.track &&
      h(
        'g',
        { key: 'tracks', class: 'tc-bar-tracks', 'aria-hidden': 'true' },
        [...new Map([...slots].map(([index, slot]) => [slot, index])).values()].flatMap((index) => {
          const y = scaleOf(index)
          const draw = horizontal ? hbarPath : barPath
          return labels.map((label, i) =>
            h('path', {
              key: `${slots.get(index)}-${labelKey(label)}`,
              class: 'tc-bar-track',
              d: draw(barLeft(index, i), barWidth, y(y.domain[0]), y(y.domain[1]), radius),
            }),
          )
        }),
      )

    const groups = series.map((s, index) => {
      // Past `dashFrom` the bars are a forecast: lighter.
      const from = s.dashFrom == null ? Number.NaN : layout.place(s.dashFrom)
      return (
        slots.has(index) &&
        h(
          'g',
          seriesAttrs(s, index),
          labels.map((label, i) => {
            const seg = segment(index, i)
            if (!seg) return null
            const y = scaleOf(index)
            const negative = seg.y1 < seg.y0
            // Leave a surface-colored gap where this segment sits on another one,
            // on the side it grows to (in pixels: up, right, or left when mirrored).
            const away = Math.sign(y(seg.y1) - y(seg.y0))
            const inner = seg.y0 === 0 ? 0 : away * gap
            const stack = inStack(index)
            const last = negative ? outer[i]?.down : outer[i]?.up
            const rounded = !stack || last === index
            const draw = horizontal ? hbarPath : barPath
            // The data end keeps the color: the mask fades the bar the way it grows.
            const direction: BarDirection = horizontal
              ? away > 0
                ? 'right'
                : 'left'
              : away > 0
                ? 'down'
                : 'up'
            const stackEnd = segment(last ?? -1, i)?.y1 ?? 0
            return h('path', {
              key: labelKey(label),
              class: [
                'tc-bar',
                stack && 'tc-bar-stacked',
                negative && 'tc-bar-negative',
                horizontal && 'tc-bar-horizontal',
                i > from && 'tc-bar-forecast',
              ],
              style: {
                ...staggerStyle(i, labels.length),
                ...(stack &&
                  stackEntrance(
                    horizontal ? (away > 0 ? 1 : 3) : away > 0 ? 2 : 0,
                    Math.abs(y(seg.y1) - y(0)),
                    Math.abs(y(stackEnd) - y(0)),
                  )),
              },
              mask: gradient ? `url(#${fadeId}-${direction})` : undefined,
              d: draw(
                barLeft(index, i),
                barWidth,
                y(seg.y0) + inner,
                y(seg.y1),
                rounded ? radius : 0,
              ),
            })
          }),
        )
      )
    })

    // Lines through the band centers, drawn after (over) every bar.
    const drawing = line?.seriesLines(
      series.map((s, index) => {
        if (!isLine(index) || ctx.hidden.has(seriesKey(s))) return null
        const y = scaleOf(index)
        const axis = axisOf(s).axis
        const points = labels.map((_, i): Point => {
          const v = s.values[i]
          if (!plottable(v, axis)) return null
          const center = x.at(i) + x.bandwidth / 2
          return horizontal ? [y(v), center] : [center, y(v)]
        })
        return {
          series: s,
          points,
          y,
          // Areas need a vertical baseline; sideways they fall back to a line.
          ...(s.type === 'area' && !horizontal
            ? { bottom: y(Math.min(Math.max(0, y.domain[0]), y.domain[1])) }
            : {}),
        }
      }),
      layout,
      { id: ctx.id, curve },
    )

    const content = [
      h('defs', { key: 'defs' }, layout.clip.def, gradient && barFadeMasks(fadeId), drawing?.defs),
      layout.background,
      // Layers are keyed: an annotation band or a grid that comes and goes must not
      // shift the series list onto another node (that would recreate every series).
      h(
        'g',
        { key: 'series', class: 'tc-series-list', 'clip-path': layout.clip.url },
        tracks,
        groups,
        drawing?.areas,
        drawing?.lines,
        features.trend?.lines(options, layout, ctx.hidden),
      ),
      layout.foreground,
    ]
    return { content, interaction }
  },
  legend: (options) => seriesLegend(options.data),
  table: (options, ctx, limit) => seriesTable(options, ctx, limit),
}
