import type { ChartType, RenderContext, RenderResult } from '../chart.ts'
import { fadeMask, hatchMask } from '../components/fade.ts'
import { feature } from '../features.ts'
import { inSight, type Rect, round } from '../layout.ts'
import { areaPath, type Curve, linePath, type Point } from '../shapes/path.ts'
import { type ChildInput, h, type VNode } from '../vnode.ts'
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
  windowed,
} from './cartesian.ts'
import { cleanData, cleanSeries } from './clean.ts'
import type { EndLabelOptions } from './end-labels.ts'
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
    const threshold = thresholdOf(series[seriesIndex] as Series)
    return threshold && value < threshold.value ? { ...at, color: threshold.color ?? BELOW } : at
  })
  const gradient = filled && fillStyle === 'gradient'
  const fadeId = `${ctx.id}-fade`
  const glowId = options.glow ? `${ctx.id}-glow` : null
  const hatchId = `${ctx.id}-hatch`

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

  /** Clip paths that cut the lines with `dashFrom` in two, or at their `threshold`. */
  const cuts: VNode[] = []

  /**
   * A series with a `threshold` drawn twice, each copy clipped to its side
   * of the value: the copy below takes the threshold color, so its line,
   * area and dots change color where the series crosses it.
   */
  const clipped = new Set<number>()
  const bySide = (index: number, draw: () => ChildInput): ChildInput => {
    const s = series[index] as Series
    const threshold = thresholdOf(s)
    if (!threshold) return draw()
    const y = scaleOf(index)
    const at = round(y(threshold.value))
    // (a value a log axis cannot place splits nothing)
    if (!Number.isFinite(at)) return draw()
    // Lower values lie below the value on screen, or above it on a reversed axis.
    const downward = y(y.domain[0]) >= y(y.domain[1])
    // The area and the line of a series share its clip paths.
    const fresh = !clipped.has(index)
    clipped.add(index)
    const clip = (side: 'above' | 'below') => {
      const id = `${ctx.id}-${side}-${index}`
      if (fresh) {
        // Everything on one side of the value, far beyond the plot.
        cuts.push(
          h(
            'clipPath',
            { key: `${side}-${seriesKey(s)}`, id },
            (side === 'above') === downward
              ? h('rect', { x: -1e5, y: -1e5, width: 2e5, height: at + 1e5 })
              : h('rect', { x: -1e5, y: at, width: 2e5, height: 2e5 }),
          ),
        )
      }
      return `url(#${id})`
    }
    return [
      h('g', { key: 'above', 'clip-path': clip('above') }, draw()),
      h(
        'g',
        {
          key: 'below',
          class: 'tc-threshold-below',
          'clip-path': clip('below'),
          // A map, so values from data cannot inject CSS (see normalizeStyle).
          style: { '--tc-series-color': threshold.color },
        },
        draw(),
      ),
    ]
  }

  /**
   * The index of the category a series turns dashed at (the next one, for a
   * date between two): `0` when all of it is a forecast, the last when
   * nothing is, `NaN` without a `dashFrom` that is on the axis.
   */
  const dashedAt = (s: Series) =>
    s.dashFrom == null
      ? Number.NaN
      : Math.min(labels.length - 1, Math.max(0, Math.ceil(layout.place(s.dashFrom))))
  /** Where the line is cut in a solid and a dashed part, or -1 when it is all one. */
  const cutAt = (s: Series) => {
    const from = dashedAt(s)
    return from > 0 && from < labels.length - 1 ? from : -1
  }
  const drawIn = options.entrance === 'draw'

  // All areas go below all lines, so a filled series never covers another line.
  const areas =
    filled &&
    h(
      'g',
      { class: 'tc-areas' },
      options.data.series.map(
        (s, index) =>
          visible(s) &&
          h(
            'g',
            seriesAttrs(s, index),
            bySide(index, () => {
              const area = (part?: 'solid' | 'dashed') =>
                h('path', {
                  key: part ?? 'area',
                  class: ['tc-area', gradient && 'tc-area-gradient'],
                  d: areaPath(drawn(index), bottom(index), { curve }),
                  mask: gradient ? `url(#${fadeId})` : undefined,
                  'clip-path': part && `url(#${ctx.id}-${part}-${index})`,
                })
              const all = dashedAt(s) === 0
              if (cutAt(s) < 0 && !all) return area()
              // Past `dashFrom`, under the dashed line, the area is hatched.
              return [
                !all && area('solid'),
                h(
                  'g',
                  { key: 'forecast', class: 'tc-area-forecast', mask: `url(#${hatchId})` },
                  area(all ? undefined : 'dashed'),
                ),
              ]
            }),
          ),
      ),
    )

  /** How far the line has to draw in before a dot at `cx` shows (`--tc-at`, from the start side). */
  const { area } = layout
  const revealAt = (cx: number) => {
    const share = area.width > 0 ? (cx - area.x) / area.width : 0
    const at = Math.round(Math.min(1, Math.max(0, ctx.rtl ? 1 - share : share)) * 100) / 100
    return { '--tc-at': at }
  }

  const shape = markerShape(options)
  const lines = options.data.series.map((s, index) => {
    if (!visible(s)) return null
    const pts = drawn(index)
    const valid = pts.filter((p): p is readonly [number, number] => p != null)
    const dots = points === 'all' ? valid : points === 'none' ? [] : valid.slice(-1)
    const d = linePath(pts, { curve })
    // The same path twice, each clipped to its side of the label: the curve stays whole.
    const from = cutAt(s)
    const cut = from >= 0
    const { dash = '5 4' } = s
    if (cut) {
      const at = round(x.at(from))
      // Everything on one side of the label, far beyond the plot.
      const side = (part: string, before: boolean) =>
        h(
          'clipPath',
          { key: `${part}-${seriesKey(s)}`, id: `${ctx.id}-${part}-${index}` },
          h('rect', { x: before ? at - 1e5 : at, y: -1e5, width: 1e5, height: 2e5 }),
        )
      const forward = x.at(0) <= at
      cuts.push(side('solid', forward), side('dashed', !forward))
    }
    return h(
      'g',
      // (The dash of a forecast is not for the part before it.)
      seriesAttrs(
        Number.isNaN(dashedAt(s)) ? s : { ...s, dash: dashedAt(s) === 0 ? dash : undefined },
        index,
      ),
      bySide(index, () => [
        glowId && h('path', { key: 'glow', class: 'tc-line-glow', d, filter: `url(#${glowId})` }),
        h('path', {
          key: 'line',
          class: ['tc-line', drawIn && 'tc-line-draw'],
          d,
          'clip-path': cut ? `url(#${ctx.id}-solid-${index})` : undefined,
          // How long the pen goes: the polyline, a little over the curve through it.
          style: drawIn ? { '--tc-length': `${Math.ceil(pathLength(pts) * 1.05)}px` } : undefined,
        }),
        cut &&
          h('path', {
            key: 'dashed',
            class: 'tc-line tc-line-dashed',
            d,
            'clip-path': `url(#${ctx.id}-dashed-${index})`,
            // A map, so values from data cannot inject CSS (see normalizeStyle).
            style: {
              '--tc-series-dash': Number.isFinite(dash) ? `${dash}px` : dash,
              // Drawing in, it shows when the pen gets to it.
              ...(drawIn ? revealAt(x.at(from)) : {}),
            },
          }),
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
      ]),
    )
  })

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
        const threshold = thresholdOf(s)
        const below = threshold && value < threshold.value
        return h(
          'g',
          {
            ...seriesAttrs(s, index),
            style: { '--tc-series-color': below ? (threshold.color ?? BELOW) : s.color },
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
      cuts,
      glowId && glowFilter(glowId, layout.area),
      filled &&
        series.some((s) => visible(s) && dashedAt(s) < labels.length - 1) &&
        hatchMask(hatchId),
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
        class: ['tc-series-list', drawIn && 'tc-draw'],
        'clip-path': layout.clip.url,
      },
      areas,
      lines,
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

/** Color of values below a threshold without a color of its own (as `.tc-threshold-below`). */
const BELOW = 'var(--tc-negative-color, var(--tc-color-8))'

/** The `threshold` of a series, when its value is a finite number. */
function thresholdOf(s: Series): { value: number; color?: string } | null {
  const { threshold } = s
  const value = typeof threshold === 'object' && threshold ? threshold.value : threshold
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const color = typeof threshold === 'object' ? threshold.color : undefined
  return color === undefined ? { value } : { value, color }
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

/** Length of the drawn segments through `points`, in pixels (gaps skipped). */
function pathLength(points: readonly Point[]): number {
  let length = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    if (a && b) length += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return length
}
