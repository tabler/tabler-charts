import type { ChartType, RenderContext, RenderResult } from '../chart.ts'
import { fadeMask } from '../components/fade.ts'
import { feature, features } from '../features.ts'
import { inSight, type Rect, round } from '../layout.ts'
import type { Curve, Point } from '../shapes/path.ts'
import { h, type VNode } from '../vnode.ts'
import {
  type CartesianOptions,
  cartesianLayout,
  categoryInteraction,
  markerShape,
  plottable,
  pointMark,
  resolveLabels,
  type Series,
  seriesAttrs,
  seriesAxes,
  seriesKey,
  seriesLegend,
  seriesScale,
  seriesTable,
  shapedClass,
  windowed,
} from './cartesian.ts'
import { cleanData, cleanSeries } from './clean.ts'
import type { EndLabelOptions } from './end-labels.ts'
import { belowColor, seriesLines } from './series-lines.ts'
import { type StackMode, stackBounds, stackSeries } from './stack.ts'

export interface LineOptions extends CartesianOptions {
  /** Interpolation between points. Defaults to `'monotone'`. */
  curve?: Curve
  /**
   * Draw dots on every point, only on the last one, or none. `'pulse'` draws
   * the last one with a ring that keeps pulsing out of it, for live data
   * (not with reduced motion or `animate: false`). Defaults to `'none'`.
   */
  points?: 'none' | 'last' | 'all' | 'pulse'
  /** Dot radius in pixels. Defaults to `4`. */
  pointRadius?: number
  /** Bridge `null` values instead of leaving gaps. Defaults to `false`. */
  connectNulls?: boolean
  /** Fill the area under each line. Defaults to `false` (`true` for `area`). */
  area?: boolean
  /**
   * Area fill style: a vertical fade (strength set by `--tc-area-gradient-start`
   * / `--tc-area-gradient-end`) or a flat wash (`--tc-area-opacity`).
   * Defaults to `'gradient'`, or `'solid'` for stacked areas.
   */
  fill?: 'gradient' | 'solid'
  /**
   * Stack series on top of each other (each line draws the running total);
   * `'percent'` shows every category as 100%. Missing values count as zero.
   */
  stacked?: StackMode
  /**
   * Draw long series with at most this many points, chosen by LTTB
   * downsampling so peaks and valleys survive. Tooltips and keyboard
   * navigation still use every value. Off by default.
   */
  decimate?: number
  /**
   * Name each line at its end: the series name and its last value beside the
   * last point, past the edge of the plot, moved apart where lines end close
   * together (a thin line then joins a label to its point). Needs
   * `@tabler/charts/end-labels` on the core. Defaults to `false`.
   */
  endLabels?: boolean | EndLabelOptions
  /**
   * A soft glow of each line's color under it, as if the line gave off light
   * (strength set by `--tc-line-glow-opacity`). Defaults to `false`.
   */
  glow?: boolean
  /**
   * How lines come in: `'reveal'` uncovers the plot from the start side,
   * `'draw'` traces each line along its path like a pen, the areas and
   * dashed parts fading in as it passes. Defaults to `'reveal'`.
   */
  entrance?: 'reveal' | 'draw'
}

/** Points in pixels for a series; `null` for missing values. */
function seriesPoints(
  series: Series,
  count: number,
  x: (i: number) => number,
  y: (v: number) => number,
  connectNulls: boolean,
  valid: (v: number | null | undefined) => v is number,
): Point[] {
  const points: Point[] = []
  for (let i = 0; i < count; i++) {
    const v = series.values[i]
    if (!valid(v)) {
      if (!connectNulls) points.push(null)
    } else {
      points.push([x(i), y(v)])
    }
  }
  return points
}

/** Render line (and optionally area) series; shared by `line` and `area`. */
export function renderLines(options: LineOptions, ctx: RenderContext, fill: boolean): RenderResult {
  const {
    curve = 'monotone',
    points = 'none',
    pointRadius = 4,
    connectNulls = false,
    area: filled = fill,
    stacked = false,
    decimate,
    // Faded layers would show light seams between stacked areas, so stacks default to solid.
    fill: fillStyle = stacked ? 'solid' : 'gradient',
  } = options
  const overhang = points === 'none' ? 2 : pointRadius + 2
  const { series } = options.data
  const count = resolveLabels(options.data).length
  const axisOf = seriesAxes(options)
  // Series on the second axis keep out of the stacks.
  const seconds = series.filter((s) => axisOf(s).second).map(seriesKey)
  const stackWithout = (hidden: ReadonlySet<string>) =>
    stackSeries(series, count, { percent: stacked === 'percent', nullAsZero: true, hidden })
  const stacks = stacked
    ? stackWithout(seconds.length ? new Set([...ctx.hidden, ...seconds]) : ctx.hidden)
    : null
  // End labels stand past the end of the lines: the plot leaves them room there.
  const ends = options.endLabels ? feature('end-labels')(options, ctx, overhang) : null
  const layout = cartesianLayout(ends?.options ?? options, ctx, {
    scale: 'point',
    zero: filled || stacks !== null,
    zero2: filled,
    overhang,
    // Dots and end labels need their room beside the plot.
    flush: points === 'none' && !ends,
    ...(stacks
      ? {
          values: stackBounds(stacks),
          allValues: () => stackBounds(stackWithout(new Set(seconds))),
        }
      : {}),
    ...(stacked === 'percent' ? { tickFormat: { style: 'percent' } } : {}),
  })
  const { x, labels } = layout
  const scaleOf = (index: number) => seriesScale(layout, series[index])
  // Areas grow from zero, or from the bottom of the plot when zero is out of view.
  const baselineOf = (index: number) => {
    const y = scaleOf(index)
    return y(Math.min(Math.max(0, y.domain[0]), y.domain[1]))
  }
  // (series left out of the stacks have empty rows there)
  const stackOf = (index: number) => (!axisOf(series[index]).second && stacks?.[index]) || null
  const interaction = categoryInteraction(layout, options, ctx, (seriesIndex, i, v) => {
    const stack = stackOf(seriesIndex)
    const value = stack ? (stack[i]?.y1 ?? 0) : v
    const at = { x: x.at(i), y: scaleOf(seriesIndex)(value) }
    // A value below its threshold wears the threshold color (hover dot, tooltip swatch).
    const color = belowColor(series[seriesIndex] as Series, value)
    return color ? { ...at, color } : at
  })
  const gradient = filled && fillStyle === 'gradient'
  const fadeId = `${ctx.id}-fade`
  const glowId = options.glow ? `${ctx.id}-glow` : null

  // Hidden series keep their index (and color slot) but draw nothing.
  const visible = (s: Series) => !ctx.hidden.has(seriesKey(s))
  const all = series.map((s, index) => {
    if (!visible(s)) return []
    const y = scaleOf(index)
    // Stacked series draw their running total.
    const stack = stackOf(index)
    const axis = axisOf(s).axis
    // (A log axis has no place for a total of zero.)
    if (stack)
      return stack.map(
        (seg, i): Point => (seg && plottable(seg.y1, axis) ? [x.at(i), y(seg.y1)] : null),
      )
    return seriesPoints(
      s,
      labels.length,
      (i) => x.at(i),
      y,
      connectNulls,
      (v) => plottable(v, axis),
    )
  })
  /** Index of the last value of a series, `-1` without any. */
  const lastValue = (s: Series): number => {
    const { axis } = axisOf(s)
    let i = Math.min(count, s.values.length) - 1
    while (i >= 0 && !plottable(s.values[i], axis)) i--
    return i
  }
  /** Indices drawn per series: a downsampled subset when `decimate` is set. */
  const kept = all.map((pts) =>
    decimate !== undefined && pts.length > decimate ? feature('decimate')(pts, decimate) : null,
  )
  const drawn = (index: number): Point[] => {
    const pts = all[index] as Point[]
    const keep = kept[index]
    return keep ? keep.map((i) => pts[i] as Point) : pts
  }
  /** Area bottom: zero, or the top of the layer below for stacks (downsampled alike). */
  const bottom = (index: number): number | (number | null)[] => {
    const stack = stackOf(index)
    if (!stack) return baselineOf(index)
    const y = scaleOf(index)
    const { axis } = axisOf(series[index])
    const bottoms = stack.map((seg) =>
      seg ? (plottable(seg.y0, axis) ? y(seg.y0) : baselineOf(index)) : null,
    )
    const keep = kept[index]
    return keep ? keep.map((i) => bottoms[i] ?? null) : bottoms
  }

  /** How far the line has to draw in before a dot at `cx` shows (`--tc-at`, from the start side). */
  const { area } = layout
  const revealAt = (cx: number) => {
    const share = area.width > 0 ? (cx - area.x) / area.width : 0
    const at = Math.round(Math.min(1, Math.max(0, ctx.rtl ? 1 - share : share)) * 100) / 100
    return { '--tc-at': at }
  }

  const shape = markerShape(options)
  const drawIn = options.entrance === 'draw'
  const drawing = seriesLines(
    series.map((s, index) => {
      if (!visible(s)) return null
      const pts = drawn(index)
      const valid = pts.filter((p): p is readonly [number, number] => p != null)
      const dots = points === 'all' ? valid : points === 'none' ? [] : valid.slice(-1)
      return {
        series: s,
        points: pts,
        y: scaleOf(index),
        ...(filled ? { bottom: bottom(index) } : {}),
        under: (d) =>
          glowId && h('path', { key: 'glow', class: 'tc-line-glow', d, filter: `url(#${glowId})` }),
        over: () =>
          dots.length > 0 &&
          h(
            'g',
            { class: 'tc-points' },
            dots.map(([cx, cy]) =>
              pointMark(
                shape,
                index,
                cx,
                'tc-point',
                round(cx),
                round(cy),
                pointRadius,
                revealAt(cx),
              ),
            ),
          ),
      }
    }),
    layout,
    {
      id: ctx.id,
      curve,
      fade: gradient ? `url(#${fadeId})` : undefined,
      pen: drawIn ? revealAt : undefined,
    },
  )

  // Rings pulsing out of the last points, outside the plot clip so they are
  // whole at its edge; in the threshold color when the line ends below it.
  const pulses =
    points === 'pulse' &&
    h(
      'g',
      { key: 'pulses', class: 'tc-pulses', 'aria-hidden': 'true' },
      series.map((s, index) => {
        const pts = all[index] ?? []
        let i = pts.length - 1
        while (i >= 0 && !pts[i]) i--
        const point = pts[i]
        if (!point || inSight(point[1], area.y, area.y + area.height).outside) return null
        const stack = stackOf(index)
        const value = stack ? (stack[i]?.y1 ?? 0) : (s.values[lastValue(s)] as number)
        return h(
          'g',
          {
            ...seriesAttrs(s, index),
            style: { '--tc-series-color': belowColor(s, value) ?? s.color },
          },
          h('circle', {
            class: 'tc-pulse',
            cx: round(point[0]),
            cy: round(point[1]),
            r: pointRadius,
          }),
        )
      }),
    )

  const content = [
    h(
      'defs',
      { key: 'defs' },
      layout.clip.def,
      gradient && fadeMask(fadeId),
      drawing.defs,
      glowId && glowFilter(glowId, layout.area),
    ),
    layout.background,
    // Layers are keyed: an annotation band or a grid that comes and goes must not
    // shift the series list onto another node (that would recreate every series).
    // Under the lines and their dots, but outside the plot clip.
    pulses,
    h(
      'g',
      {
        key: 'series',
        class: ['tc-series-list', drawIn && 'tc-draw', shapedClass(options)],
        'clip-path': layout.clip.url,
      },
      drawing.areas,
      drawing.lines,
      features.trend?.lines(options, layout, ctx.hidden),
    ),
    layout.foreground,
    // Where each line ends: its last value (the running total in a stack, where gaps count as zero).
    ends?.layer(
      all.map((pts, i) => (stackOf(i) ? pts.slice(0, lastValue(series[i] as Series) + 1) : pts)),
      layout.area,
    ),
  ]
  return { content, interaction }
}

/**
 * Line chart: one line per series over category labels.
 *
 * ```ts
 * new Chart('#el', {
 *   type: line,
 *   data: { labels: ['Jan', 'Feb', 'Mar'], series: [{ name: 'Sales', values: [3, 5, 4] }] },
 * })
 * ```
 */
export const line: ChartType<LineOptions> = {
  name: 'line',
  clean: cleanData(cleanSeries),
  prepare: windowed,
  windowed: true,
  render: (options, ctx) => renderLines(options, ctx, false),
  legend: (options) => seriesLegend(options.data),
  table: (options, ctx, limit) => seriesTable(options, ctx, limit),
}

/**
 * The blur under glowing lines, a little below them. It covers the plot in
 * user space: a flat line has no height for a box relative to it.
 */
function glowFilter(id: string, area: Rect): VNode {
  return h(
    'filter',
    {
      id,
      filterUnits: 'userSpaceOnUse',
      x: round(area.x - 20),
      y: round(area.y - 20),
      width: round(area.width + 40),
      height: round(area.height + 40),
    },
    h('feOffset', { dy: 3 }),
    h('feGaussianBlur', { stdDeviation: 4 }),
  )
}
