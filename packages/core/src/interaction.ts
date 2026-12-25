import type { Rect } from './layout.ts'

/** One series' value at a hovered position. */
export interface HitItem {
  /** Series name. */
  name: string
  /** Position of the series in `data.series`. */
  seriesIndex: number
  /** Custom series color, if one was set. */
  color?: string
  /**
   * Key of the legend entry the mark belongs to, when that is not the one of
   * its series (`seriesIndex`); `''` for a mark that several entries share.
   */
  entry?: string
  value: number | null
  /**
   * What a value label writes on the mark, when that is not `value`: the sum
   * of several series that share a mark, or `null` for a mark left blank.
   */
  marked?: number | null
  /** Value formatted for display (tooltips). */
  text: string
  /**
   * Anchor of the value in chart pixels (point, bar end); `y` is `null` for
   * gaps. At the edge of the plot for a value that is `outside`.
   */
  x: number
  y: number | null
  /** The value is past the `min` or `max` of its axis, so its place is not in the plot. */
  outside?: boolean
  /** The mark's rectangle (bar, segment, cell) as far as it is in sight, for value labels inside it. */
  box?: Rect
  /** The mark is a segment of a stack, with no free end: its value label goes in its middle. */
  stacked?: true
}

/**
 * The value of a named trend line of a series at a hovered category: read in
 * the tooltip under its series, with no mark of its own to point at.
 */
export interface HitTrend {
  /** Name of the trend line. */
  name: string
  /** Position of its series in `data.series`. */
  seriesIndex: number
  /** Custom color of the line, or of its series, if one was set. */
  color?: string
  value: number
  /** Value formatted for display (tooltips). */
  text: string
}

/** What lies under the pointer. */
export interface Hit {
  /** Category index. */
  index: number
  /** Category label. */
  label: string | number
  /** The category as a timestamp, on a time axis (`x: { type: 'time' }`). */
  time?: number
  /** Label formatted for display (tooltips). */
  title: string
  /** Anchor x of the category in chart pixels (for crosshairs and tooltips); the plot center for horizontal bars. */
  x: number
  /** Plot area, in chart pixels. */
  area: Rect
  /** Axis the categories run along; `'y'` for horizontal bars. Defaults to `'x'`. */
  axis?: 'x' | 'y'
  /** Center of the category along y, when categories run along y. */
  y?: number
  /** Every series' value at this category. */
  items: HitItem[]
  /** The named trend lines of those series that have a value at this category. */
  trends?: HitTrend[]
  /** Series of the mark directly under the pointer (e.g. a bar), if any. */
  seriesIndex?: number
  /** The shape that marks the hit; a crosshair when left out. */
  highlight?: Highlight
  /**
   * The value under the pointer on the value axis (cartesian charts, for a
   * hit from the pointer): what `crosshair: { value: true }` shows.
   */
  cursor?: HitCursor
}

/** The value under the pointer, read off the value axis. */
export interface HitCursor {
  value: number
  /** The value formatted like the axis, with the precision of a pixel. */
  text: string
  /** Where the pointer is along the value axis, in chart pixels. */
  position: number
  /** The side of the plot the value axis is on. */
  side: 'left' | 'right' | 'bottom'
  /** The axis is hidden (`y.show: false`): the value is written inside the plot. */
  inside?: boolean
}

/**
 * The one shape drawn to mark a hit, in chart pixels:
 *
 * - `crosshair`: a vertical line through the category across the plot, and
 *   a dot on every value (point charts);
 * - `band`: the category's band behind the series (bars);
 * - `spoke`: a line from `x1, y1` to `x2, y2` (a radar spoke), and a dot on
 *   every value; keyboard tooltips anchor on the value itself;
 * - `halo`: path data `d` drawn translated by `x` / `y` in the color of the
 *   hit's series (a ring around a pie slice); `under` draws it below the
 *   chart instead of above, so it never covers the labels;
 * - `line`: path data `d`, the whole line of the hit's series drawn again over
 *   the others (which the stylesheet fades), and a dot on every value.
 */
export type Highlight =
  | { kind: 'crosshair' }
  | { kind: 'band'; x: number; y: number; width: number; height: number }
  | { kind: 'spoke'; x1: number; y1: number; x2: number; y2: number }
  | {
      kind: 'line'
      d: string
      /** The clip path (`url(#…)`) that cuts the marks of the chart. */
      clip?: string
    }
  | {
      kind: 'halo'
      d: string
      x?: number
      y?: number
      under?: boolean
      /** The clip path (`url(#…)`) that cuts the marks of the chart, so the halo ends with them. */
      clip?: string
    }

/** Maps a point in chart pixels to what lies there. */
export type HitTester = (x: number, y: number) => Hit | null

/** How a rendered chart answers pointer and keyboard interaction. */
export interface Interaction {
  /** What lies at a point in chart pixels. */
  hitTest: HitTester
  /** The hit for a category by index (keyboard navigation), optionally focused on a series. */
  hitIndex(index: number, seriesIndex?: number): Hit | null
  /** Number of categories. */
  count: number
  /** The index of the category with a label (at that time, on a time axis), or `-1`. Left out, the labels of the hits are compared. */
  indexOf?(label: string | number): number
  /**
   * Categories fill a grid column by column, this many to a column (the days
   * of a calendar in weeks): left and right move by a column, up and down by one.
   */
  rows?: number
  /** Categories run from the right: the left arrow key goes to the next one. */
  reversed?: boolean
}

/** The index of each category label (and of its time), per render of a chart. */
const indexes = /* @__PURE__ */ new WeakMap<Interaction, Map<string | number, number>>()

/** Whether a hit is the category with a label, or with a timestamp on a time axis. */
export const isAt = (hit: Hit | null, label: string | number): boolean =>
  hit?.label === label || hit?.time === label

/** The index of the (first) category with `label`, or at that time, in a rendered chart, if it has one. */
export function indexOfLabel(interaction: Interaction, label: string | number): number | undefined {
  if (interaction.indexOf) {
    const found = interaction.indexOf(label)
    return found < 0 ? undefined : found
  }
  let index = indexes.get(interaction)
  if (!index) {
    index = new Map()
    for (let i = 0; i < interaction.count; i++) {
      const hit = interaction.hitIndex(i)
      for (const key of [hit?.label, hit?.time]) {
        if (key !== undefined && !index.has(key)) index.set(key, i)
      }
    }
    indexes.set(interaction, index)
  }
  return index.get(label)
}

/** Identity of a hit, used to emit hover changes only when it changes. */
export function hitKey(hit: Hit | null): string {
  return hit ? `${hit.index}:${hit.seriesIndex ?? ''}` : ''
}

/**
 * Convert a pointer position to chart pixels, accounting for the SVG being
 * scaled by CSS (e.g. `max-width: 100%`).
 */
export function toChartPoint(
  svg: Element,
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const rect = svg.getBoundingClientRect()
  const sx = rect.width > 0 ? width / rect.width : 1
  const sy = rect.height > 0 ? height / rect.height : 1
  return { x: (clientX - rect.left) * sx, y: (clientY - rect.top) * sy }
}
