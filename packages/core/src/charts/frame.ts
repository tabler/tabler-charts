import type { RenderContext } from '../chart.ts'
import { axisSize, axisTitleSize, type Tick } from '../components/axis.ts'
import {
  estimateTextWidth,
  type InsetsInput,
  LINE_HEIGHT,
  type PlotFrame,
  plotFrame,
} from '../layout.ts'

/** Least space between the plot and the edge of the chart, where no axis stands. */
const EDGE = 8

/** An axis the plot makes room for: its labels (none when hidden) and its title. */
export interface FrameAxis {
  /** Labels to measure, in the order of the axis; their positions mean nothing. */
  ticks: readonly Tick[]
  title?: string | undefined
}

const NO_AXIS: FrameAxis = { ticks: [] }

/** What stands around a plot area. */
export interface AxisFrameOptions {
  padding?: InsetsInput | undefined
  /** The axis on the start side. */
  start: FrameAxis
  /** A second axis, on the end side. */
  end?: FrameAxis | null
  /** The axes beside the plot have labels on its corners, which need half a line above and below. */
  corners?: boolean
  /** The axis below; its first and last labels may reach past the plot. */
  below: FrameAxis & {
    /** Labels turned 90°. */
    rotate?: boolean
    /** It runs against the reading direction: its first label is on the end side. */
    backwards?: boolean
    /** Bands its labels are centered on; without them, they are centered on the plot's edges. */
    bands?: number | undefined
  }
  /** How far marks reach past the plot (points on its edge). */
  overhang?: number
  /** Space something above the plot needs. */
  above?: number | undefined
  /** Least space around the plot. Defaults to 8 beside it, and half of that above and below. */
  edge?: number
  /** With no axis or title around it, the plot runs to the sides of the chart: only strokes reach past it. */
  flush?: boolean | undefined
}

/**
 * Place the plot area of a chart so everything around it fits: the labels and
 * titles of its axes, the labels that reach past its corners, and the marks
 * on its edge. For either reading direction.
 */
export function axisFrame(ctx: RenderContext, options: AxisFrameOptions): PlotFrame {
  const { fontSize, width } = ctx
  const { padding, start, below, overhang = 0, above = 0, edge = EDGE } = options
  const end = options.end ?? NO_AXIS
  const { ticks, rotate = false, bands = Number.POSITIVE_INFINITY } = below
  const size = (position: 'left' | 'right' | 'bottom', axis: FrameAxis) =>
    axisSize(position, axis.ticks, fontSize, { rotate }) + axisTitleSize(axis.title, fontSize)
  const startSize = size('left', start)
  const endSize = size('right', end)
  const line = fontSize * LINE_HEIGHT
  // Half a line for the label on a corner of the plot, when there is one.
  const corner = (labels: number) => (options.corners && labels ? Math.ceil(line / 2) : 0)
  // Half the width of the outer labels below: what is centered on an edge of the plot.
  const outer = [ticks[0], ticks[ticks.length - 1]].map((tick) =>
    tick ? (rotate ? line : estimateTextWidth(tick.label, fontSize)) / 2 : 0,
  ) as [number, number]
  if (below.backwards) outer.reverse()
  const steps = Math.max(1, bands) * 2
  const beside =
    options.flush && !(startSize + endSize + size('bottom', below)) ? 0 : Math.max(overhang, edge)

  return plotFrame(ctx, padding, (pad) => {
    // On bands a label is centered half a step from the edge: only what is wider needs margin.
    const sides = (plot: number) => ({
      start: pad.start + Math.max(startSize, Math.ceil(outer[0] - plot / steps), beside),
      end: pad.end + Math.max(endSize, Math.ceil(outer[1] - plot / steps), beside),
    })
    // The step depends on the margins, so they are worked out twice.
    const both = sides(width - pad.start - pad.end - startSize - endSize)
    return {
      ...sides(width - both.start - both.end),
      top:
        pad.top +
        Math.max(corner(start.ticks.length + end.ticks.length), overhang, edge / 2, above),
      bottom:
        pad.bottom +
        Math.max(
          // Without an axis below, the lowest label beside the plot still needs half a line.
          size('bottom', below) + (ticks.length ? 0 : corner(start.ticks.length)),
          overhang,
          edge / 2,
        ),
    }
  })
}
