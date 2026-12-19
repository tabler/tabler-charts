/**
 * Trend lines: lines worked out from the values of a series (`series.trend`),
 * drawn over it in its color. A straight line of best fit, a moving average,
 * or the average or median as a level line.
 *
 * They are worked out from the whole series before a `view` cuts it, so a line
 * stays the same while the reader zooms and moves along the data.
 */
import type { HitTrend } from '../interaction.ts'
import { round } from '../layout.ts'
import { linePath, type Point } from '../shapes/path.ts'
import { type ClassValue, h, type VNode } from '../vnode.ts'
import {
  type CartesianLayout,
  type CartesianOptions,
  isTimeAxis,
  plottable,
  resolveLabels,
  type Series,
  seriesAxes,
  seriesKey,
  seriesScale,
  TRENDS,
  type TrendLine,
  type ValueAxisOptions,
} from './cartesian.ts'
import { finite, isRecord, list } from './clean.ts'
import { toMs } from './moment.ts'
import { groupAttrs, type Named } from './named.ts'

/**
 * What a trend line shows:
 *
 * - `linear`: the straight line of best fit (least squares);
 * - `movingAverage`: the average of the last `window` values at each category;
 * - `average` and `median`: a level line at that value.
 */
export type TrendType = 'linear' | 'movingAverage' | 'average' | 'median'

export interface TrendOptions {
  type: TrendType
  /** How many categories a `movingAverage` covers, the current one included. Defaults to `7`. */
  window?: number
  /**
   * A name for the line. With one, its value at a category is a row of the
   * tooltip, under its series, and a column of the data table (and of a CSV export).
   */
  name?: string
  /** Custom color; the color of the series when left out. Unsafe values are ignored, as for a series. */
  color?: string
  /** Dash and gap length in pixels, or a full `stroke-dasharray`; overrides `--tc-trend-dash`. */
  dash?: number | string
  /** Line width in pixels; overrides `--tc-trend-width`. */
  width?: number
  /** Extra classes on the line. */
  class?: ClassValue
}

/** A trend line by its type alone, or with options. */
export type TrendInput = TrendType | TrendOptions

/**
 * The trend line of a scatter series: the line of best fit alone, without a
 * `window` (it has none) or a `name` (a scatter chart reads its points, not
 * the line).
 */
export type ScatterTrendInput =
  | 'linear'
  | (Omit<TrendOptions, 'type' | 'window' | 'name'> & { type: 'linear' })

/** A straight line through points: `y = slope * x + intercept`. */
export interface Regression {
  slope: number
  intercept: number
  /** How well the line fits, `0…1` (the coefficient of determination). */
  r2: number
}

const TYPES: readonly unknown[] = ['linear', 'movingAverage', 'average', 'median']

/** A number a chart can draw (see `finite`). */
const isNumber = (v: unknown): v is number => typeof v === 'number' && finite(v) === v

/** Only the numbers of a list. */
const numbersOf = (values: readonly unknown[]): number[] => list(values).filter(isNumber)

/** A number that can be drawn, or `null`. */
const drawable = (v: number): number | null => (isNumber(v) ? v : null)

/**
 * The line of best fit through `points` (least squares), or `null` when there
 * is none: fewer than two points, or all of them at one `x`. Points that are
 * missing or not finite are skipped.
 *
 * ```ts
 * linearRegression([[0, 1], [1, 3], [2, 5]]) // { slope: 2, intercept: 1, r2: 1 }
 * ```
 */
export function linearRegression(
  points: readonly (readonly [x: number, y: number] | null | undefined)[],
): Regression | null {
  const valid = list(points).filter(
    (p): p is readonly [number, number] => Array.isArray(p) && isNumber(p[0]) && isNumber(p[1]),
  )
  const n = valid.length
  if (n < 2) return null
  let mx = 0
  let my = 0
  for (const [x, y] of valid) {
    mx += x / n
    my += y / n
  }
  // Sums around the means: timestamps are large numbers a long way from zero.
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (const [x, y] of valid) {
    sxx += (x - mx) * (x - mx)
    sxy += (x - mx) * (y - my)
    syy += (y - my) * (y - my)
  }
  const slope = sxy / sxx
  const intercept = my - slope * mx
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy)
  return sxx > 0 && drawable(slope) !== null && drawable(intercept) !== null
    ? { slope, intercept, r2: drawable(r2) ?? 0 }
    : null
}

/** The window of a moving average: a whole number of at least 2, or 7. */
const windowOf = (window: unknown): number => {
  const size = Math.floor(finite(window) ?? 0)
  return size >= 2 ? size : 7
}

/**
 * The average of the last `window` values at each place, the value there
 * included: `null` until a whole window lies behind a place, and where the
 * window holds no value. Missing values are skipped, so a window with gaps is
 * the average of what it has.
 *
 * ```ts
 * movingAverage([1, 2, 3, 4, 5], 3) // [null, null, 2, 3, 4]
 * ```
 */
export function movingAverage(
  values: readonly (number | null | undefined)[],
  window = 7,
): (number | null)[] {
  const size = windowOf(window)
  const all = list(values).map(finite)
  return all.map((_, i) => {
    if (i < size - 1) return null
    let sum = 0
    let count = 0
    for (let j = i - size + 1; j <= i; j++) {
      const v = all[j]
      if (v != null) {
        sum += v
        count++
      }
    }
    return count ? drawable(sum / count) : null
  })
}

/** The average of the values that are numbers, or `null` without any. */
export function average(values: readonly (number | null | undefined)[]): number | null {
  const all = numbersOf(values)
  // Each value by the count, so that a sum of large values stays finite.
  return all.length ? drawable(all.reduce((sum, v) => sum + v / all.length, 0)) : null
}

/**
 * The median of the values that are numbers (of an even count, the average of
 * the two in the middle), or `null` without any.
 */
export function median(values: readonly (number | null | undefined)[]): number | null {
  const all = numbersOf(values).sort((a, b) => a - b)
  if (!all.length) return null
  const mid = all.length >> 1
  const upper = all[mid] as number
  return all.length % 2 ? upper : drawable((all[mid - 1] as number) / 2 + upper / 2)
}

/** A color, dash or name from outside: text only. */
const textOf = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)

/**
 * The trend lines a series asks for, as options: what is not a type or does
 * not name one is left out, and options of the wrong kind are dropped.
 */
export function trendSpecs(trend: unknown): TrendOptions[] {
  const given = Array.isArray(trend) ? trend : trend == null ? [] : [trend]
  const out: TrendOptions[] = []
  for (const input of given) {
    const spec: Record<string, unknown> = isRecord(input) ? input : { type: input }
    if (!TYPES.includes(spec.type)) continue
    const dash = textOf(spec.dash) ?? finite(spec.dash) ?? undefined
    const fixed: TrendOptions = { type: spec.type as TrendType }
    const name = textOf(spec.name)
    const color = textOf(spec.color)
    const width = finite(spec.width)
    if (spec.type === 'movingAverage') fixed.window = windowOf(spec.window)
    if (name) fixed.name = name
    if (color) fixed.color = color
    if (dash !== undefined) fixed.dash = dash
    if (width !== null) fixed.width = width
    if (spec.class) fixed.class = spec.class as ClassValue
    out.push(fixed)
  }
  return out
}

/** The values of one trend line over `values`, from the first to the last of them; `null` when there is no line. */
function trendValues(
  spec: TrendOptions,
  values: readonly (number | null)[],
  at: (index: number) => number,
): (number | null)[] | null {
  const first = values.findIndex((v) => v !== null)
  let last = values.length - 1
  while (last >= 0 && values[last] == null) last--
  if (first < 0) return null
  const within = (line: (index: number) => number | null) =>
    values.map((_, i) => (i >= first && i <= last ? line(i) : null))

  if (spec.type === 'movingAverage') {
    const averages = movingAverage(values, spec.window)
    const out = within((i) => averages[i] ?? null)
    return out.some((v) => v !== null) ? out : null
  }
  if (spec.type === 'linear') {
    const fit = linearRegression(values.map((v, i) => (v === null ? null : [at(i), v])))
    return fit && within((i) => drawable(fit.intercept + fit.slope * at(i)))
  }
  const level = spec.type === 'median' ? median(values) : average(values)
  return level === null ? null : within(() => level)
}

/** How many decimals a value is written with, up to 6 (`0` for a gap). */
function decimals(value: number | null): number {
  let digits = 0
  while (value !== null && digits < 6 && Math.round(value * 10 ** digits) / 10 ** digits !== value)
    digits++
  return digits
}

/**
 * The options of a line, area or bar chart with the trend lines of its series
 * worked out (`bars`: of a bar chart, where a series is a bar unless its `type`
 * says otherwise; read from the chart type when left out). A series in a
 * stack gets none: its values are not where its marks are.
 */
export function resolveTrends<O extends object>(
  given: O,
  bars: boolean = (given as { type?: { name?: unknown } }).type?.name === 'bar',
): O {
  // (Asked of every chart with a window of categories: candles have no series.)
  const options = given as O & CartesianOptions
  const { data } = options
  if (!Array.isArray(data?.series) || !data.series.some((s) => s.trend)) return given
  const labels = resolveLabels(data)
  // Dates stand at their real distance on a time axis of points: so does the fit.
  const times =
    !bars && isTimeAxis(options) ? labels.map((label) => toMs(label, options.x?.utc)) : null
  const at = (index: number) => times?.[index] ?? index
  const axisOf = seriesAxes(options)
  const stacked = !!(options as { stacked?: unknown }).stacked
  let changed = false
  const series = data.series.map((s): Series => {
    const specs = trendSpecs(s.trend)
    const { second, axis } = axisOf(s)
    const inStack = stacked && !second && !(bars && (s.type ?? 'bar') !== 'bar')
    if (!specs.length || inStack) return s
    const values = labels.map((_, i) => {
      const v = s.values[i]
      return plottable(v, axis) ? v : null
    })
    // One decimal more than the values of the series are given with.
    // (Not `Math.max(...)`: a series may have more values than a call takes arguments.)
    const digits = 1 + values.reduce<number>((most, v) => Math.max(most, decimals(v)), 0)
    const lines: TrendLine[] = []
    specs.forEach((spec, n) => {
      const line = trendValues(spec, values, at)
      if (line) lines.push({ ...spec, key: `${spec.type}-${n}`, values: line, digits })
    })
    if (!lines.length) return s
    changed = true
    return { ...s, [TRENDS]: lines }
  })
  return changed ? { ...options, data: { ...data, series } } : options
}

/** `movingAverage` as the class `tc-trend-moving-average`. */
const typeClass = (type: TrendType): string =>
  `tc-trend-${type === 'movingAverage' ? 'moving-average' : type}`

/**
 * The path of one trend line through `points`, in the look its options ask
 * for. Over bars (`cased`) a wider line in the color of the surface goes under
 * it: a line in the color of its series would be lost on the bars.
 */
function trendPath(
  line: Omit<TrendLine, 'values' | 'digits'>,
  points: readonly Point[],
  cased = false,
): VNode[] {
  const { dash, width } = line
  const d = linePath(points, { curve: 'linear' })
  // A map, so values from data cannot inject CSS (see normalizeStyle).
  const style = {
    '--tc-series-color': line.color,
    '--tc-trend-dash': Number.isFinite(dash) ? `${dash}px` : dash,
    '--tc-trend-width': Number.isFinite(width) ? `${width}px` : undefined,
  }
  const path = h('path', {
    key: line.key,
    class: ['tc-trend', typeClass(line.type), line.class],
    d,
    style,
  })
  return cased
    ? [h('path', { key: `${line.key}-casing`, class: 'tc-trend-casing', d, style }), path]
    : [path]
}

/** The group of the trend lines of a series, in its color slot. */
const trendGroup = (series: Named, index: number, paths: VNode[]): VNode =>
  h('g', groupAttrs(series, index), paths)

/**
 * The trend lines of a line, area or bar chart, over its series (`null`
 * without any): one group per series that shows, in its color slot, so the
 * legend dims and highlights the lines with their series.
 */
export function trendLines(
  options: CartesianOptions,
  layout: CartesianLayout,
  hidden: ReadonlySet<string>,
): VNode | null {
  const { x, horizontal } = layout
  const axisOf = seriesAxes(options)
  const groups: VNode[] = []
  options.data.series.forEach((s, index) => {
    const lines = s[TRENDS]
    if (!lines || hidden.has(seriesKey(s))) return
    const y = seriesScale(layout, s)
    const { axis } = axisOf(s)
    const pointAt = (value: number | null | undefined, i: number): Point => {
      // (A log axis has no place for zero and below.)
      if (!plottable(value, axis)) return null
      const across = x.at(i) + x.bandwidth / 2
      const along = y(value)
      return horizontal ? [round(along), round(across)] : [round(across), round(along)]
    }
    groups.push(
      trendGroup(
        s,
        index,
        lines.flatMap((line) => {
          const points = line.values.map(pointAt)
          // A straight line needs its two ends only, unless the axis bends it (log).
          const straight = line.type !== 'movingAverage' && axis.scale !== 'log'
          const drawn = points.filter((p) => p != null)
          return trendPath(
            line,
            straight ? [drawn[0], drawn[drawn.length - 1]] : points,
            x.bandwidth > 0,
          )
        }),
      ),
    )
  })
  return groups.length ? h('g', { key: 'trends', class: 'tc-trends' }, groups) : null
}

/**
 * The value of a trend line as it is read: an average of whole numbers has
 * endless decimals, of which one says enough.
 */
function readValue(line: TrendLine, value: number | null | undefined): number | null {
  if (value == null) return null
  const rounded = Math.round(value * 10 ** line.digits) / 10 ** line.digits
  return drawable(rounded) ?? value
}

/** The named trend lines of the series that show, as they are read at category `index` (if any are). */
export function trendHits(
  series: readonly Series[],
  index: number,
  { hidden }: { hidden: ReadonlySet<string> },
  /** How each series writes a value. */
  cells: readonly ((value: number | null | undefined) => string)[],
): HitTrend[] | undefined {
  const out: HitTrend[] = []
  series.forEach((s, seriesIndex) => {
    if (hidden.has(seriesKey(s))) return
    for (const line of s[TRENDS] ?? []) {
      const value = readValue(line, line.values[index])
      if (!line.name || value === null) continue
      const trend: HitTrend = {
        name: line.name,
        seriesIndex,
        value,
        text: cells[seriesIndex]?.(value) ?? '',
      }
      const color = line.color ?? s.color
      if (color) trend.color = color
      out.push(trend)
    }
  })
  return out.length ? out : undefined
}

/** The columns of the data table for the named trend lines of a series, written by `cell` like its values. */
export function trendColumns<C>(
  series: Series,
  cell: C,
): { name: string; cell: C; values: readonly (number | null)[] }[] {
  return (series[TRENDS] ?? [])
    .filter((line) => line.name)
    .map((line) => ({
      name: line.name as string,
      cell,
      values: line.values.map((v) => readValue(line, v)),
    }))
}

/** How many points draw a line of best fit that a log axis bends. */
const SAMPLES = 32

/**
 * The lines of best fit of a scatter series (`linear` trends only), from its
 * lowest to its highest `x`: a group in its color slot, or `null` without a
 * line. Each has a casing under it, to show on the points it runs through.
 */
export function scatterTrends(
  series: Named & { trend?: unknown },
  index: number,
  points: readonly { x: number | string; y: number }[],
  x: { scale: (value: number) => number; axis: ValueAxisOptions },
  y: { scale: (value: number) => number; axis: ValueAxisOptions },
): VNode | null {
  const specs = trendSpecs(series.trend).filter((spec) => spec.type === 'linear')
  if (!specs.length) return null
  const pairs = points.map((p): [number, number] => [p.x as number, p.y])
  const fit = linearRegression(pairs)
  if (!fit) return null
  // (Not `Math.min(...)`: a series may have more points than a call takes arguments.)
  let from = Number.POSITIVE_INFINITY
  let to = Number.NEGATIVE_INFINITY
  for (const [value] of pairs) {
    if (value < from) from = value
    if (value > to) to = value
  }
  const logX = x.axis.scale === 'log'
  // Two ends on straight axes; along a log axis, steps that are even on screen.
  const steps = logX || y.axis.scale === 'log' ? SAMPLES : 1
  const line: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const value = logX ? from * (to / from) ** t : from + (to - from) * t
    const fitted = fit.intercept + fit.slope * value
    const px = x.scale(value)
    const py = plottable(fitted, y.axis) ? y.scale(fitted) : Number.NaN
    line.push(Number.isFinite(px) && Number.isFinite(py) ? [round(px), round(py)] : null)
  }
  return trendGroup(
    series,
    index,
    specs.flatMap((spec, n) => trendPath({ ...spec, key: `linear-${n}` }, line, true)),
  )
}
