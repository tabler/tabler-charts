import type { ChartType } from '../chart.ts'
import type { Hit, Interaction } from '../interaction.ts'
import type { InsetsInput } from '../layout.ts'
import { round } from '../layout.ts'
import { rectPath } from '../shapes/rect.ts'
import { h } from '../vnode.ts'
import type { Annotation } from './annotations.ts'
import {
  type CartesianOptions,
  type CategoryAxisOptions,
  cartesianLayout,
  categoryInteraction,
  type Label,
  labelKey,
  seriesTable,
  type ValueAxisOptions,
} from './cartesian.ts'
import { cleanData, finite, isRecord, label, list, records, text } from './clean.ts'

/**
 * One group of values: the values themselves (the chart works the box out),
 * or the five numbers of the box when they are already known.
 */
export interface BoxplotGroup {
  /** The category under the box. */
  name: Label
  /** The values of the group. With them, the five numbers below are not read. */
  values?: readonly (number | null)[]
  /** End of the lower whisker. */
  min?: number
  /** Lower edge of the box: a quarter of the values lie below it. */
  q1?: number
  /** The line in the box: half of the values lie below it. */
  median?: number
  /** Upper edge of the box: a quarter of the values lie above it. */
  q3?: number
  /** End of the upper whisker. */
  max?: number
  /** Values past the whiskers, drawn as dots (with `values`, they are found by the chart). */
  outliers?: readonly number[]
}

export interface BoxplotOptions {
  data: readonly BoxplotGroup[]
  /**
   * Where the whiskers of a group given as `values` end: `'tukey'` (the
   * default) at the last value within 1.5 times the height of the box from
   * it, with the values past that as outliers; `'minmax'` at the lowest and
   * the highest value.
   */
  whiskers?: 'tukey' | 'minmax'
  /** Maximum box width in pixels. Defaults to `40`. */
  maxBoxWidth?: number
  /** Share of each category left empty between boxes, `0…1`. Defaults to `0.3`. */
  groupPadding?: number
  /** Corner radius of the boxes. Defaults to `2`. */
  radius?: number
  /** Radius of the outlier dots. Defaults to `2.5`. */
  outlierRadius?: number
  /** Names of the five numbers in the tooltip and the table. Default to `'Max'`, `'Q3'`, `'Median'`, `'Q1'` and `'Min'`. */
  names?: { max?: string; q3?: string; median?: string; q1?: string; min?: string }
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
  x?: CategoryAxisOptions
  y?: ValueAxisOptions
  /** Reference lines and bands, e.g. a limit the values should stay under. */
  annotations?: readonly Annotation[]
}

/** The five numbers, from the top down: the order of the tooltip. */
const PARTS = ['max', 'q3', 'median', 'q1', 'min'] as const
const NAMES = { max: 'Max', q3: 'Q3', median: 'Median', q1: 'Q1', min: 'Min' }

const COLOR = 'var(--tc-boxplot-color,var(--tc-color-1))'

/** A box as it is drawn. */
interface Box {
  min: number
  q1: number
  median: number
  q3: number
  max: number
  outliers: readonly number[]
}

/** The value a share `p` of the sorted values lie below (between two values, on the line from one to the other). */
function quantile(sorted: readonly number[], p: number): number {
  const at = (sorted.length - 1) * p
  const lo = Math.floor(at)
  const a = sorted[lo] as number
  const b = sorted[Math.min(sorted.length - 1, lo + 1)] as number
  return a + (b - a) * (at - lo)
}

/** The box of a group: from its values, else from its five numbers; `null` when it has neither. */
function boxOf(group: BoxplotGroup, minmax: boolean): Box | null {
  const sorted = (group.values ?? []).filter((v): v is number => v !== null).sort((a, b) => a - b)
  if (sorted.length) {
    const q1 = quantile(sorted, 0.25)
    const q3 = quantile(sorted, 0.75)
    const reach = minmax ? Number.POSITIVE_INFINITY : (q3 - q1) * 1.5
    const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach)
    return {
      // (The box itself is always within its own reach.)
      min: Math.min(inside[0] ?? q1, q1),
      q1,
      median: quantile(sorted, 0.5),
      q3,
      max: Math.max(inside[inside.length - 1] ?? q3, q3),
      outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach),
    }
  }
  const five = PARTS.map((part) => finite(group[part]))
  if (five.includes(null)) return null
  // Numbers given out of order still make a box.
  const [min, q1, median, q3, max] = (five as number[]).sort((a, b) => a - b) as [
    number,
    number,
    number,
    number,
    number,
  ]
  return { min, q1, median, q3, max, outliers: group.outliers ?? [] }
}

/** The boxes as five series, for the shared axes, tooltip and table. */
function asCartesian(options: BoxplotOptions, boxes: readonly (Box | null)[]): CartesianOptions {
  const out: CartesianOptions = {
    data: {
      labels: options.data.map((group) => group.name),
      series: PARTS.map((part) => ({
        name: options.names?.[part] ?? NAMES[part],
        values: boxes.map((box) => box?.[part] ?? null),
      })),
    },
  }
  if (options.x) out.x = options.x
  if (options.y) out.y = options.y
  if (options.padding !== undefined) out.padding = options.padding
  if (options.annotations) out.annotations = options.annotations
  return out
}

const boxesOf = (options: BoxplotOptions): (Box | null)[] =>
  options.data.map((group) => boxOf(group, options.whiskers === 'minmax'))

/**
 * Box plot: how the values of each group are spread. A box from the first
 * to the third quartile with a line at the median, whiskers to the lowest
 * and the highest value within reach, and dots for the values past them.
 * Give the values of each group, or its five numbers. `--tc-boxplot-color`
 * colors the boxes.
 *
 * ```ts
 * new Chart('#el', {
 *   type: boxplot,
 *   data: [
 *     { name: 'Mon', values: [12, 15, 15, 18, 22, 24, 41] },
 *     { name: 'Tue', min: 9, q1: 13, median: 16, q3: 21, max: 27 },
 *   ],
 * })
 * ```
 */
export const boxplot: ChartType<BoxplotOptions> = {
  name: 'boxplot',
  clean: (options) => {
    const names = isRecord(options.names) ? options.names : {}
    return {
      ...cleanData((data) =>
        records(data, (group) => ({
          ...group,
          name: label(group.name),
          values: group.values === undefined ? undefined : list(group.values).map(finite),
          outliers: list(group.outliers)
            .map(finite)
            .filter((v): v is number => v !== null),
        })),
      )(options),
      names: Object.fromEntries(
        PARTS.flatMap((part) => (names[part] == null ? [] : [[part, text(names[part])]])),
      ),
    }
  },
  render(options, ctx) {
    const { maxBoxWidth = 40, groupPadding = 0.3, radius = 2, outlierRadius = 2.5 } = options
    const boxes = boxesOf(options)
    const cartesian = asCartesian(options, boxes)
    const layout = cartesianLayout(cartesian, ctx, {
      scale: 'band',
      zero: false,
      // The outliers lie past the whiskers.
      values: boxes.flatMap((box) => (box ? [box.min, box.max, ...box.outliers] : [])),
      overhang: outlierRadius,
      paddingInner: groupPadding,
      paddingOuter: groupPadding / 2,
    })
    const { x, y, labels } = layout
    const width = Math.max(1, Math.min(maxBoxWidth, x.bandwidth))
    const center = (i: number) => x.at(i) + x.bandwidth / 2
    /** The box of a group on the screen: its top and its height (a flat one is still 1px). */
    const body = (box: Box) => {
      const top = Math.min(y(box.q1), y(box.q3))
      return { top, height: Math.max(Math.abs(y(box.q1) - y(box.q3)), 1) }
    }

    const base = categoryInteraction(layout, cartesian, ctx, (_, i, v) => ({
      x: center(i),
      y: y(v),
      color: COLOR,
    }))
    // Five numbers on one box have no room for value labels: they are read in the tooltip.
    const read = (hit: Hit | null): Hit | null =>
      hit && { ...hit, items: hit.items.map((item) => ({ ...item, marked: null })) }
    const interaction: Interaction = {
      ...base,
      hitIndex: (i, s) => read(base.hitIndex(i, s)),
      hitTest: (px, py) => read(base.hitTest(px, py)),
    }

    const marks = boxes.map((box, i) => {
      if (!box) return null
      const cx = round(center(i))
      const left = round(center(i) - width / 2)
      const right = round(center(i) + width / 2)
      const cap = (v: number) => `M${round(cx - width / 4)},${round(y(v))}H${round(cx + width / 4)}`
      const { top, height } = body(box)
      return h(
        'g',
        { key: labelKey(labels[i] as Label), class: 'tc-boxplot-box' },
        // From each edge of the box to the end of its whisker, with a cap there.
        h('path', {
          class: 'tc-boxplot-whisker',
          d: `M${cx},${round(y(box.q3))}V${round(y(box.max))}${cap(box.max)}M${cx},${round(y(box.q1))}V${round(y(box.min))}${cap(box.min)}`,
        }),
        h('path', {
          class: 'tc-boxplot-body',
          // A flat box (all its values alike) is a line: no corners to round.
          d: rectPath(left, round(top), right - left, round(height), height > 1 ? radius : 0),
        }),
        h('path', {
          class: 'tc-boxplot-median',
          d: `M${left},${round(y(box.median))}H${right}`,
        }),
        box.outliers.map((v, n) =>
          h('circle', {
            key: `outlier-${n}`,
            class: 'tc-boxplot-outlier',
            cx,
            cy: round(y(v)),
            r: outlierRadius,
          }),
        ),
      )
    })

    const content = [
      h('defs', { key: 'defs' }, layout.clip.def),
      layout.background,
      h(
        'g',
        { key: 'series', class: 'tc-series-list tc-boxplot-boxes', 'clip-path': layout.clip.url },
        marks,
      ),
      layout.foreground,
    ]
    return { content, interaction }
  },
  table: (options, ctx, limit) => seriesTable(asCartesian(options, boxesOf(options)), ctx, limit),
}
