import type { Chart } from '../chart.ts'
import { toChartPoint } from '../interaction.ts'
import type { Rect } from '../layout.ts'
import { countOf, labelKeys, least } from './range.ts'
import { type Slid, slide } from './slide.ts'

export type Point = [number, number]

export const SVG_NS = 'http://www.w3.org/2000/svg'

/** The plot of a chart: its area and how its categories run, in chart pixels. */
export interface Plot {
  area: Rect
  /** Whether the categories run along y (horizontal bars). */
  vertical: boolean
  reversed: boolean
  /** Where the category at an index (of what is drawn) stands along its axis. */
  at(index: number): number | undefined
  /**
   * How far the category at an index (of what is drawn) reaches past where it
   * stands, towards the one before it (`-1`) or after it (`1`): half the way,
   * and into a gap in the data no deeper than the category on its other side.
   */
  reach(index: number, side: -1 | 1): number
  /** Moves a range of categories, of the whole data, by pixels along the axis. */
  slide(range: readonly [number, number], pixels: number): Slid
}

/** What the zoom and the brush read of a chart: its svg, its plot, and where a pointer is on it. */
export interface PlotTools {
  /** The svg of the chart, once it is drawn. */
  svg(): Element | null
  plot(): Plot | undefined
  /** A point of the screen in chart pixels (kept on the plot), and whether it is on the plot. */
  locate(x: number, y: number): { at: Point; inside: boolean } | undefined
  /** Whether an event happened on the plot of the chart, not on a control over it. */
  onPlot(event: MouseEvent): boolean
}

export function plotTools(chart: Chart<object>): PlotTools {
  const host = chart.element
  const svg = () => host.querySelector(':scope > svg.tc-chart')
  /** The plot area and the direction of its categories, in chart pixels. */
  const plot = (): Plot | undefined => {
    const interaction = chart.interaction
    const hit = interaction?.hitIndex(0)
    if (!hit || !interaction) return undefined
    const vertical = hit.axis === 'y'
    const along = (h: typeof hit) => (vertical ? (h.y as number) : h.x)
    const last = interaction.count - 1
    const end = interaction.hitIndex(last)
    const length = (vertical ? hit.area.height : hit.area.width) || 1
    const at = (index: number) => {
      const found = interaction.hitIndex(index)
      return found ? along(found) : undefined
    }
    const between = (a: number, b: number) => {
      const [from, to] = [at(a), at(b)]
      return from === undefined || to === undefined ? undefined : Math.abs(to - from)
    }
    const reversed = !!interaction.reversed
    return {
      area: hit.area,
      vertical,
      reversed,
      at,
      reach(index, side) {
        const ahead = between(index, index + side)
        const behind = between(index, index - side)
        if (ahead === undefined) return behind === undefined ? length : behind / 2
        return Math.min(ahead / 2, behind ?? ahead)
      },
      slide(range, pixels) {
        // Points stand at their time on a time axis; bars, and anything else, are evenly spaced.
        const timed = hit.time !== undefined && hit.highlight?.kind !== 'band'
        const places = timed
          ? (labelKeys(chart, true) as number[])
          : Array.from({ length: countOf(chart) }, (_, i) => i)
        const drawn = timed ? (end?.time ?? 0) - (hit.time as number) : last
        const across = (end && Math.abs(along(end) - along(hit))) || length
        // (A single category takes the whole plot, like the average one of the data.)
        const all = (places[places.length - 1] as number) - (places[0] as number)
        const perPixel = (drawn || all / Math.max(1, places.length - 1)) / across
        return slide(places, range, (reversed ? -pixels : pixels) * perPixel, least(chart))
      },
    }
  }
  /** A point of the screen in chart pixels, and whether it is on the plot. */
  const locate = (x: number, y: number): { at: Point; inside: boolean } | undefined => {
    const el = svg()
    const area = plot()?.area
    if (!el || !area) return undefined
    const { width, height } = chart.size
    const p = toChartPoint(el, x, y, width, height)
    const inside =
      p.x >= area.x && p.x <= area.x + area.width && p.y >= area.y && p.y <= area.y + area.height
    const within = (value: number, low: number, size: number) =>
      Math.min(low + size, Math.max(low, value))
    return {
      at: [within(p.x, area.x, area.width), within(p.y, area.y, area.height)],
      inside,
    }
  }
  /** Whether an event happened on the plot of the chart, not on a control over it. */
  const onPlot = (event: MouseEvent) =>
    (event.target as Element | null)?.closest?.('svg.tc-chart') === svg() &&
    !!locate(event.clientX, event.clientY)?.inside
  return { svg, plot, locate, onPlot }
}
