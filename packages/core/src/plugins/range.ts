import type { Chart } from '../chart.ts'
import { type CartesianData, labelKey, resolveLabels } from '../charts/cartesian.ts'
import { finite } from '../charts/clean.ts'
import { toMs } from '../charts/moment.ts'
import { categoryCount, type ViewWindow, viewRange, type Zoomable } from '../charts/view.ts'

/** The first and the last category of a range, both included. */
export type Range = [number, number]

/** Whether the chart type of a chart has categories the zoom and the brush can window. */
export const windowedType = (chart: Chart<object>): boolean => chart.config.type.windowed === true

/** The options the zoom and the brush read. */
export type Config = Zoomable & {
  data: CartesianData | readonly { x: never }[]
  x?: { type?: string; utc?: boolean }
  sync?: string
}

export const configOf = (chart: Chart<object>): Config => chart.config as unknown as Config
export const isBrush = (chart: Chart<object>): boolean => !!configOf(chart).brush
/** The option a chart keeps its range in: the mark of a brush, the view of any other chart. */
export const rangeKey = (chart: Chart<object>): 'selection' | 'view' =>
  isBrush(chart) ? 'selection' : 'view'
export const countOf = (chart: Chart<object>): number => categoryCount(configOf(chart).data)
export const rangeOf = (chart: Chart<object>): Range =>
  viewRange(configOf(chart)[rangeKey(chart)], countOf(chart))
export const whole = (chart: Chart<object>, [start, end]: Range): boolean =>
  start === 0 && end >= countOf(chart) - 1

/** The fewest categories a reader can choose, less one: the smallest distance from start to end. */
export function least(chart: Chart<object>): number {
  const { brush, zoom } = configOf(chart)
  const options = brush || zoom
  const min = typeof options === 'object' ? finite(options.min) : null
  return Math.max(0, Math.min(countOf(chart), Math.round(min ?? 2)) - 1)
}

/** Whether the categories of a chart are dates on a time axis. */
const isTimed = (chart: Chart<object>): boolean => configOf(chart).x?.type === 'time'

/** The keys of a chart's labels, in order, once per data; as timestamps when `timed`. */
const keys = /* @__PURE__ */ new WeakMap<object, (string | number)[]>()
const times = /* @__PURE__ */ new WeakMap<object, (string | number)[]>()
export function labelKeys(chart: Chart<object>, timed = false): (string | number)[] {
  const { data, x } = configOf(chart)
  const cache = timed ? times : keys
  let list = cache.get(data)
  if (!list) {
    const labels = Array.isArray(data)
      ? data.map((candle) => candle.x)
      : resolveLabels(data as CartesianData)
    list = labels.map(timed ? (label) => toMs(label, x?.utc) : labelKey)
    cache.set(data, list)
  }
  return list
}

/** The index of the key closest to `time`. */
const nearest = (keys: readonly number[], time: number): number => {
  let best = 0
  keys.forEach((key, i) => {
    if (Math.abs(key - time) < Math.abs((keys[best] as number) - time)) best = i
  })
  return best
}

/**
 * A range of one list of categories in another list, where the lists need not
 * be the same; `undefined` when the other has nothing of it.
 *
 * Dates on two time axes (`timed`) go to the closest date. The last date
 * stands for the time up to where the next one would be (a month, say), and
 * the first likewise. Other labels are names: the range covers those both
 * lists have, and lists without a name in common share their indexes.
 */
export function mapRange(
  source: readonly (string | number)[],
  [start, end]: Range,
  target: readonly (string | number)[],
  timed: boolean,
): Range | undefined {
  const last = target.length - 1
  if (last < 0) return undefined
  if (timed) {
    const times = target as readonly number[]
    const at = (i: number) => times[i] as number
    const [from, to] = [source[start] as number, source[end] as number]
    if (to < at(0) - (at(Math.min(1, last)) - at(0))) return undefined
    if (from > at(last) + (at(last) - at(Math.max(0, last - 1)))) return undefined
    return [nearest(times, from), nearest(times, to)]
  }
  const places = new Map<string | number, number>()
  target.forEach((key, i) => {
    if (!places.has(key)) places.set(key, i)
  })
  let range: Range | undefined
  for (let i = start; i <= end; i++) {
    const key = source[i] as string | number
    // A name used twice is the one at the same place, when that has it.
    const at = target[i] === key ? i : places.get(key)
    if (at !== undefined)
      range = range ? [Math.min(range[0], at), Math.max(range[1], at)] : [at, at]
  }
  if (range || source.some((key) => places.has(key))) return range
  return [Math.min(start, last), Math.min(end, last)]
}

/** The range of `from` in the categories of `to`; `undefined` when `to` has nothing of it. */
export function rangeIn(from: Chart<object>, to: Chart<object>): Range | undefined {
  // Between two time axes the time counts, not how it is written.
  const stamps = [from, to].map((chart) => (isTimed(chart) ? labelKeys(chart, true) : [Number.NaN]))
  const timed = stamps.every((keys) => keys.every(Number.isFinite))
  const [source, target] = timed ? stamps : [labelKeys(from), labelKeys(to)]
  return mapRange(source as number[], rangeOf(from), target as number[], timed)
}

/** The range the reader chose, with the labels in it and whether it reached the end of the data. */
interface Choice {
  range: ViewWindow
  labels: (string | number)[]
  last: boolean
}
const choices = /* @__PURE__ */ new WeakMap<Chart<object>, Choice>()

/** Whether the range of a chart is one the reader chose, not one the page gave. */
export const isChosen = (chart: Chart<object>): boolean => choices.has(chart)

/**
 * Sets the range of a chart. One the reader `chose` stays on its labels
 * when the data changes (see `followRange()`).
 */
export function setRange(chart: Chart<object>, [start, end]: Range, chose = true): void {
  // Everything is no range at all, so data that grows later stays in it.
  const range = whole(chart, [start, end]) ? undefined : { start, end }
  if (range && chose) {
    const labels = labelKeys(chart).slice(start, end + 1)
    choices.set(chart, { range, labels, last: end >= countOf(chart) - 1 })
  } else choices.delete(chart)
  chart.update({ [rangeKey(chart)]: range } as never)
}

/**
 * Keeps the range the reader chose on its labels, before the chart is drawn
 * with other data. A range that reached the end of the data moves with the
 * end, so new points stay in sight; one with too few labels left shows
 * everything. A range the page gave stays on its indexes.
 */
export function followRange(chart: Chart<object>): void {
  const choice = choices.get(chart)
  if (!choice) return
  const { range, labels } = choice
  if (!windowedType(chart) || configOf(chart)[rangeKey(chart)] !== range) {
    choices.delete(chart)
    return
  }
  const now = labelKeys(chart)
  const last = now.length - 1
  const { start, end } = range as { start: number; end: number }
  const still = now[start] === labels[0] && now[end] === labels[labels.length - 1]
  if (still && (!choice.last || end === last)) return
  const has = new Set(now)
  const left = labels.filter((label) => has.has(label))
  let from = now.indexOf(left[0] as string | number)
  let to = now.indexOf(left[left.length - 1] as string | number, from)
  if (choice.last && left.length) {
    from = Math.max(0, last - (end - start))
    to = last
  }
  setRange(chart, left.length && to - from >= least(chart) ? [from, to] : [0, last])
}
