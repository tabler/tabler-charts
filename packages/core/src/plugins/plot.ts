import type { Chart } from '../chart.ts'
import { toChartPoint } from '../interaction.ts'
import type { Rect } from '../layout.ts'

export type Point = [number, number]

/** The chart types whose categories can be zoomed and brushed. */
export const TYPES: ReadonlySet<string> = new Set(['line', 'area', 'bar', 'candlestick'])

/** How far a pointer has to move, in pixels, before a press becomes a drag and stops being a click. */
export const DRAG_THRESHOLD = 4
export const SVG_NS = 'http://www.w3.org/2000/svg'

/** The plot of a chart: its area and how its categories run, in chart pixels. */
export interface Plot {
  area: Rect
  /** Whether the categories run along y (horizontal bars). */
  vertical: boolean
  reversed: boolean
  /** The pixels from one category to the next. */
  step: number
  /** Where the category at an index (of what is drawn) stands along its axis. */
  at(index: number): number | undefined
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
    // The pixels from one category to the next (the whole plot for a single one).
    const step =
      (end && last > 0 && Math.abs(along(end) - along(hit)) / last) ||
      (vertical ? hit.area.height : hit.area.width) ||
      1
    return {
      area: hit.area,
      vertical,
      reversed: !!interaction.reversed,
      step,
      at: (index) => {
        const at = interaction.hitIndex(index)
        return at ? along(at) : undefined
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
