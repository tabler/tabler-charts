import {
  type CartesianData,
  type CartesianOptions,
  categoryPlaces,
  type Label,
  resolveLabels,
  type Series,
  TRENDS,
} from './cartesian.ts'
import { finite } from './clean.ts'

/**
 * The categories a chart shows, as indexes into its labels, both included.
 * A side left out runs to that end of the data.
 */
export interface ViewWindow {
  /** Index of the first category shown. Defaults to `0`. */
  start?: number
  /** Index of the last category shown. Defaults to the last one. */
  end?: number
}

export interface ZoomOptions {
  /** Zoom with the wheel (and a pinch on a trackpad). Defaults to `true`. */
  wheel?: boolean
  /** Show the zoom in, zoom out and reset buttons. Defaults to `true`. */
  controls?: boolean
  /** The fewest categories a reader can zoom in to. Defaults to `2`. */
  min?: number
  /** Names of the buttons, for a page in another language. */
  labels?: { in?: string; out?: string; reset?: string }
}

/** The options of a chart that can show a window of its categories. */
export interface Zoomable {
  /**
   * Let the reader zoom along the categories: with the wheel, by dragging
   * over a range, with a pinch, the buttons or the `+`, `-` and `0` keys;
   * Shift with a drag, the wheel or an arrow key moves the range. The range
   * shown lives in `view`. Needs `import '@tabler/charts/zoom'`.
   */
  zoom?: boolean | ZoomOptions
  /**
   * The range of categories shown; the value axis follows the values in it.
   * Set it to show a part of the data, read it from `chart.config.view`
   * after a zoom. Needs `import '@tabler/charts/zoom'`.
   */
  view?: ViewWindow | undefined
  /**
   * Make the chart a brush: it shows all its data with a range marked on
   * it, which the reader moves, resizes by its ends or draws again, and
   * which charts in the same `sync` group take as their `view` (matched by
   * label). Zooming one of them moves the range too. The range lives in
   * `selection`. `min` is the fewest categories it can cover (2 by
   * default). The brush and the charts of its group leave more space
   * around their plots so that these start and end together, on top of
   * their own `padding`; `align: false` leaves them as they are. Needs `import '@tabler/charts/zoom'`.
   */
  brush?: boolean | { min?: number; align?: boolean }
  /** The range marked on a brush; everything when left out. */
  selection?: ViewWindow | undefined
}

type Windowed = Zoomable & {
  data: CartesianData | readonly unknown[]
  x?: { format?: (label: Label, index: number) => string }
}

/** How many categories the data of a chart has (candles, or labels). */
export const categoryCount = (data: Windowed['data']): number =>
  Array.isArray(data) ? data.length : resolveLabels(data as CartesianData).length

/** The first and last index of a view over `count` categories, within the data. */
export function viewRange(view: ViewWindow | undefined, count: number): [number, number] {
  const last = Math.max(0, count - 1)
  const within = (value: number, low: number) => Math.min(last, Math.max(low, Math.round(value)))
  const start = within(finite(view?.start) ?? 0, 0)
  return [start, within(finite(view?.end) ?? last, start)]
}

/**
 * The options of a chart with only the categories of its `view`: the chart
 * type then draws them like any other data, so axes, stacks, tooltips and
 * the table all follow the range shown.
 */
export function viewWindow<O extends object>(options: O): O {
  const { data, view, x } = options as Windowed
  const [start, end] = viewRange(view, categoryCount(data))
  if (start === 0 && end >= categoryCount(data) - 1) return options
  const cut = <T>(list: readonly T[]): T[] => list.slice(start, end + 1)
  const out = { ...options } as Windowed
  // A custom format still gets the index of the label in the whole data (`-1` for a time tick).
  const format = x?.format
  if (format)
    out.x = { ...x, format: (label, index) => format(label, index < 0 ? index : index + start) }
  if (Array.isArray(data)) {
    out.data = cut(data)
    return out as O
  }
  const all = data as CartesianData
  const labels = resolveLabels(all)
  const place = categoryPlaces(options as CartesianOptions, labels)
  out.data = {
    ...all,
    labels: cut(labels),
    series: all.series.map((series): Series => {
      const next = { ...series, values: cut(series.values) }
      // A label the range leaves out still tells what is a forecast: all of it, or none.
      const from = series.dashFrom == null ? Number.NaN : place(series.dashFrom)
      if (from < start) next.dashFrom = Number.NEGATIVE_INFINITY
      if (from > end) next.dashFrom = Number.POSITIVE_INFINITY
      // Trend lines are worked out from all the values: the range shows its part of them.
      const trends = series[TRENDS]
      if (trends) next[TRENDS] = trends.map((line) => ({ ...line, values: cut(line.values) }))
      return next
    }),
  }
  return out as O
}
