/**
 * Series drawn as lines and areas along the categories: all of a line or area
 * chart, and the ones over the bars in a bar chart (`series.type`), which gets
 * this module as the `line` feature. What a series says about its line (`dash`,
 * `dashFrom`, `threshold`) is read here, so it means the same in both.
 */
import { hatchMask } from '../components/fade.ts'
import { round } from '../layout.ts'
import type { LinearScale } from '../scales/linear.ts'
import { areaPath, type Curve, linePath, type Point } from '../shapes/path.ts'
import { type ChildInput, h, type VNode } from '../vnode.ts'
import { type CartesianLayout, type Series, seriesAttrs, seriesKey } from './cartesian.ts'

/** One series to draw, in pixels. */
export interface SeriesLine {
  series: Series
  /** Points in pixels; `null` for gaps. */
  points: readonly Point[]
  /** The value axis it is drawn on. */
  y: LinearScale
  /** Where the area under the line ends (vertical charts); no area when left out. */
  bottom?: number | readonly (number | null)[]
  /** More marks of the series, below and above its line; they change color at a threshold too. */
  under?: (d: string) => ChildInput
  over?: () => ChildInput
}

export interface SeriesLinesOptions {
  /** Prefix of the ids of clip paths and masks. */
  id: string
  curve: Curve
  /** Mask that fades the areas down (the url of a `fadeMask()`); a flat wash when left out. */
  fade?: string | undefined
  /** Trace the lines like a pen: the style of a mark that shows when the pen gets to `x`. */
  pen?: ((x: number) => Record<string, number>) | undefined
}

/** Color of values below a threshold without a color of its own (as `.tc-threshold-below`). */
const BELOW = 'var(--tc-negative-color, var(--tc-color-8))'

/** The `threshold` of a series, when its value is a finite number. */
function thresholdOf({ threshold }: Series): { value: number; color?: string | undefined } | null {
  const given = typeof threshold === 'object' && threshold ? threshold : { value: threshold }
  return Number.isFinite(given.value) ? (given as { value: number; color?: string }) : null
}

/** The color a value wears when it is below the threshold of its series (hover dot, tooltip swatch). */
export function belowColor(series: Series, value: number): string | undefined {
  const threshold = thresholdOf(series)
  return threshold && value < threshold.value ? (threshold.color ?? BELOW) : undefined
}

/**
 * The lines of a chart and the areas under them, by series index (`null` for
 * a series that draws none), with the `defs` they need. The areas go below all
 * lines, so a filled series never covers another line.
 */
export function seriesLines(
  list: readonly (SeriesLine | null)[],
  { x, labels, place, horizontal }: CartesianLayout,
  { id, curve, fade, pen }: SeriesLinesOptions,
): { defs: VNode[]; areas: VNode | null; lines: (VNode | null)[] } {
  const defs: VNode[] = []
  const areas: VNode[] = []
  const last = labels.length - 1
  let hatched = false

  /** A clip path over all on one side of a place along x (or y), far beyond the plot. */
  const clip = (
    s: Series,
    index: number,
    part: string,
    at: number,
    alongX: boolean,
    before: boolean,
  ) => {
    const clipId = `${id}-${part}-${index}`
    const from = before ? at - 1e5 : at
    defs.push(
      h(
        'clipPath',
        { key: `${part}-${seriesKey(s)}`, id: clipId },
        h(
          'rect',
          alongX
            ? { x: from, y: -1e5, width: 1e5, height: 2e5 }
            : { x: -1e5, y: from, width: 2e5, height: 1e5 },
        ),
      ),
    )
    return `url(#${clipId})`
  }

  const lines = list.map((item, index) => {
    if (!item) return null
    const { series: s, points, y, bottom, under, over } = item

    // The category the series turns dashed at (the next one, for a date between
    // two): the first when all of it is a forecast, the last when nothing is.
    const from =
      s.dashFrom == null ? Number.NaN : Math.min(last, Math.max(0, Math.ceil(place(s.dashFrom))))
    const forecast = from === 0
    const { dash = '5 4' } = s
    // The same path twice, each clipped to its side of the label: the curve stays whole.
    let solid: string | undefined
    let dashed: string | undefined
    const cut = x.at(from) + x.bandwidth / 2
    if (from > 0 && from < last) {
      const forward = x.at(0) <= x.at(from)
      solid = clip(s, index, 'solid', round(cut), !horizontal, forward)
      dashed = clip(s, index, 'dashed', round(cut), !horizontal, !forward)
    }

    // A series with a `threshold` is drawn twice, each copy clipped to its side
    // of the value: the copy below takes the threshold color, so its line, area
    // and dots change color where the series crosses it.
    let bySide = (draw: () => ChildInput): ChildInput => draw()
    const threshold = thresholdOf(s)
    const at = threshold ? round(y(threshold.value)) : Number.NaN
    // (a value a log axis cannot place splits nothing)
    if (threshold && Number.isFinite(at)) {
      // Whether higher values come first on screen (above, or at the left): as a
      // rule upright, but not on a reversed axis.
      const [d0, d1] = y.domain
      const higherFirst = y(Math.max(d0, d1)) < y(Math.min(d0, d1))
      const above = clip(s, index, 'above', at, horizontal, higherFirst)
      const below = clip(s, index, 'below', at, horizontal, !higherFirst)
      bySide = (draw) => [
        h('g', { key: 'above', 'clip-path': above }, draw()),
        h(
          'g',
          {
            key: 'below',
            class: 'tc-threshold-below',
            'clip-path': below,
            // A map, so values from data cannot inject CSS (see normalizeStyle).
            style: { '--tc-series-color': threshold.color },
          },
          draw(),
        ),
      ]
    }

    if (bottom !== undefined) {
      if (from < last) hatched = true
      const d = areaPath(points, bottom, { curve })
      const area = (part?: string, clipPath?: string) =>
        h('path', {
          key: part ?? 'area',
          class: ['tc-area', fade && 'tc-area-gradient'],
          d,
          mask: fade,
          'clip-path': clipPath,
        })
      areas.push(
        h(
          'g',
          seriesAttrs(s, index),
          bySide(() =>
            dashed || forecast
              ? // Past `dashFrom`, under the dashed line, the area is hatched.
                [
                  dashed && area('solid', solid),
                  h(
                    'g',
                    { key: 'forecast', class: 'tc-area-forecast', mask: `url(#${id}-hatch)` },
                    dashed ? area('dashed', dashed) : area(),
                  ),
                ]
              : area(),
          ),
        ),
      )
    }

    const d = linePath(points, { curve })
    return h(
      'g',
      // (The dash of a forecast is not for the part before it.)
      seriesAttrs(Number.isNaN(from) ? s : { ...s, dash: forecast ? dash : undefined }, index),
      bySide(() => [
        under?.(d),
        h('path', {
          key: 'line',
          class: ['tc-line', pen && 'tc-line-draw'],
          d,
          'clip-path': solid,
          // How long the pen goes: the polyline, a little over the curve through it.
          style: pen && { '--tc-length': `${Math.ceil(pathLength(points) * 1.05)}px` },
        }),
        dashed &&
          h('path', {
            key: 'dashed',
            class: 'tc-line tc-line-dashed',
            d,
            'clip-path': dashed,
            // A map, so values from data cannot inject CSS (see normalizeStyle).
            style: {
              '--tc-series-dash': Number.isFinite(dash) ? `${dash}px` : dash,
              // Drawing in, it shows when the pen gets to it.
              ...pen?.(cut),
            },
          }),
        over?.(),
      ]),
    )
  })

  if (hatched) defs.push(hatchMask(`${id}-hatch`))
  return { defs, areas: areas.length ? h('g', { class: 'tc-areas' }, areas) : null, lines }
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
