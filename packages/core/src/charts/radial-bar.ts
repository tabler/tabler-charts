import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, RenderResult, TableContext } from '../chart.ts'
import { formatDetail, formatTicks, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { estimateTextWidth, type InsetsInput, innerRect, insets, round } from '../layout.ts'
import { arcNode, sweep as sweepArcs } from '../render/sweep.ts'
import { niceDomain, ticks as tickValues } from '../scales/ticks.ts'
import { arcCentroid, arcPathStable, DEG, HALO } from '../shapes/arc.ts'
import { type ClassValue, h } from '../vnode.ts'
import { numberCell } from './cell.ts'
import { cleanData, cleanItems } from './clean.ts'
import { fit } from './fit.ts'
import { fitRing, maxRadius } from './fit-ring.ts'
import type { Icon } from './icons.ts'
import { groupAttrs, keyOf, legendItems } from './named.ts'

/** One bar of a radial bar chart. */
export interface RadialBarItem {
  name: string
  /** Its value; below zero it counts as zero, past the end of the scale the bar is full. */
  value: number
  /** Stable identity for keyed updates and legend toggles. Defaults to `name`. */
  id?: string
  /**
   * Custom color; overrides the palette slot via `--tc-series-color`.
   * Values that could inject CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color?: string
  /**
   * A small drawing beside the name (a logo, a flag): path data in a 24 × 24
   * box, or `{ viewBox, paths }` with colors. Needs `@tabler/charts/icons` on
   * the core.
   */
  icon?: Icon
  /** Extra classes on the group of the bar. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend, when the chart has one). */
  hidden?: boolean
}

export interface RadialBarOptions {
  /** The bars, from the outside in. */
  data: readonly RadialBarItem[]
  /** End of the scale all bars share. Defaults to a round number above the largest value. */
  max?: number
  /** Where the bars start, in degrees clockwise from 12 o'clock. Defaults to `0`. */
  startAngle?: number
  /** Degrees the whole scale spans, `0…360`. Defaults to `270`. */
  angle?: number
  /** Thickness of a bar in pixels. By default the bars fill the outer part of the circle, up to `16` each. */
  thickness?: number
  /** Space between bars in pixels. Defaults to `4`. */
  gap?: number
  /** Corner radius of the bars. Defaults to half the thickness (round caps). */
  cornerRadius?: number
  /** Format of the values (ticks, tooltip, table). */
  format?: NumberFormat
  /**
   * Names of the bars where they start, in the part of the circle the scale
   * leaves open. Defaults to `true`; without them (`false`, or when the bars
   * start sideways or leave no room) the legend names the bars.
   */
  labels?: boolean
  /** Values of the scale around the bars. Defaults to `true`. */
  ticks?: boolean
  /**
   * Largest diameter of the outer bar, in pixels: it stays centered in a larger
   * chart and still shrinks in a smaller one. By default it fills the chart.
   */
  maxSize?: number
  /** Extra space around the chart, in pixels. */
  padding?: InsetsInput
}

const FULL = Math.PI * 2
/** Length of a tick mark, and its distance from the bars and from its label. */
const TICK = 4
/** Space between the start of a bar and its name. */
const LABEL_GAP = 8

interface Bar {
  data: RadialBarItem
  index: number
  /** Slot among the visible bars, from the outside in. */
  position: number
}

const startOf = (options: RadialBarOptions): number => (options.startAngle ?? 0) * DEG
const sweepOf = (options: RadialBarOptions): number =>
  Math.min(360, Math.max(0, options.angle ?? 270)) * DEG

/**
 * The side the names are written on: `-1` to the left of the start of the
 * bars, `1` to the right, `0` for no names (turned off, bars that start
 * sideways, or less than an eighth of the circle left open).
 */
function labelSide(options: RadialBarOptions): number {
  const across = Math.cos(startOf(options))
  return options.labels === false || Math.abs(across) < 0.5 || FULL - sweepOf(options) < FULL / 8
    ? 0
    : across > 0
      ? -1
      : 1
}

/** End of the scale: `max`, or a round number above the largest value. */
function scaleMax(options: RadialBarOptions): number {
  if ((options.max as number) > 0) return options.max as number
  const top = Math.max(0, ...options.data.map((item) => item.value))
  return top > 0 ? niceDomain(0, top)[1] : 1
}

/** The bars that show: with no legend to toggle them, the ones not `hidden` in the data. */
function visible(options: RadialBarOptions, hidden: ReadonlySet<string>): Bar[] {
  const legend = !labelSide(options)
  return options.data
    .map((data, index) => ({ data, index }))
    .filter((bar) => !(legend ? hidden.has(keyOf(bar.data)) : bar.data.hidden))
    .map((bar, position) => ({ ...bar, position }))
}

function renderRadialBar(options: RadialBarOptions, ctx: RenderContext): RenderResult {
  const { width, height, locale, fontSize } = ctx
  const gap = Math.max(0, options.gap ?? 4)
  const start = startOf(options)
  const sweep = sweepOf(options)
  const max = scaleMax(options)
  const bars = visible(options, ctx.hidden)
  const side = labelSide(options)
  const value = formatDetail(options.format, locale)

  // The scale: a few round values, the last one left out where it would meet the first.
  const marks = options.ticks === false ? [] : tickValues(0, max)
  if (sweep > FULL - 1e-6 && marks.length > 1) marks.pop()
  const tickText = formatTicks(marks[1] ?? max, options.format, locale)
  const tickRoom = marks.length ? TICK * 3 : 0
  const textWidth = (text: string) => estimateTextWidth(text, fontSize)

  const pad = insets(options.padding, 0)
  // Room for the values of the scale: a quarter of the width at most, so long numbers leave a chart.
  const roomX = Math.max(
    HALO,
    tickRoom && Math.min(width / 4, tickRoom + Math.max(...marks.map(tickText).map(textWidth))),
  )
  const roomY = Math.max(HALO, tickRoom && tickRoom + fontSize)
  const area = innerRect(width, height, {
    top: pad.top + roomY,
    right: pad.right + roomX,
    bottom: pad.bottom + roomY,
    left: pad.left + roomX,
  })
  // Names take at most a third of the width; the circle makes room for them.
  const nameRoom = side
    ? Math.min(area.width / 3, Math.max(0, ...bars.map((bar) => textWidth(bar.data.name))))
    : 0
  const reach = nameRoom ? side * (nameRoom + LABEL_GAP) : 0
  const { outer, cx, cy } = fitRing(
    area,
    start,
    sweep,
    maxRadius(options.maxSize),
    0,
    0,
    Math.min(0, reach),
    Math.max(0, reach),
  )

  // Bars fill the outer 70% of the radius, unless they are given a thickness.
  const count = Math.max(1, bars.length)
  const thickness = Math.max(
    1,
    options.thickness ?? Math.min(16, (outer * 0.7 - gap * (count - 1)) / count),
  )
  const cornerRadius = options.cornerRadius ?? thickness / 2

  const radii = (bar: Bar, grow = 0) => {
    const r1 = Math.max(0, outer - bar.position * (thickness + gap))
    return { innerRadius: Math.max(0, r1 - thickness - grow), outerRadius: r1 + grow }
  }
  const fraction = (bar: Bar) => Math.min(1, Math.max(0, bar.data.value / max))
  const geometry = (bar: Bar, grow = 0) => ({
    ...radii(bar, grow),
    startAngle: start,
    endAngle: start + sweep * fraction(bar),
    cornerRadius,
  })

  const hitFor = (bar: Bar): Hit => {
    const [x, y] = arcCentroid(geometry(bar))
    const item: HitItem = {
      name: bar.data.name,
      seriesIndex: bar.index,
      value: bar.data.value,
      text: value(bar.data.value),
      x: cx + x,
      y: cy + y,
    }
    if (bar.data.color) item.color = bar.data.color
    return {
      index: bar.position,
      label: bar.data.name,
      title: '',
      x: cx + x,
      area: { x: cx - outer, y: cy - outer, width: outer * 2, height: outer * 2 },
      items: [item],
      seriesIndex: bar.index,
      // The bar, slightly enlarged.
      highlight: { kind: 'halo', d: arcPathStable(geometry(bar, 2)), x: cx, y: cy },
    }
  }

  const interaction: Interaction = {
    count: bars.length,
    hitIndex: (position) => {
      const bar = bars[position]
      return bar ? hitFor(bar) : null
    },
    hitTest(px, py) {
      const r = Math.hypot(px - cx, py - cy)
      // How far past the start of the scale, clockwise; the ends reach 2px further, like the sides.
      const reach = 2 / Math.max(r, 2)
      const turn = (Math.atan2(px - cx, cy - py) - start + reach) % FULL
      if ((turn + FULL) % FULL > sweep + reach * 2) return null
      const bar = bars.find((bar) => {
        const { innerRadius, outerRadius } = radii(bar, 2)
        return r >= innerRadius && r <= outerRadius
      })
      return bar ? hitFor(bar) : null
    },
  }

  const groups = bars.map((bar) =>
    h(
      'g',
      groupAttrs(bar.data, bar.index),
      // Each path keeps its arc, so a new value sweeps it around the center (see `sweep`).
      arcNode('tc-radial-bar-track', { ...geometry(bar), endAngle: start + sweep }),
      arcNode('tc-radial-bar-arc', geometry(bar)),
    ),
  )

  // A name stands beside the start of its bar, as long as the open part of the circle is wide there.
  const open = FULL - sweep
  const names = side
    ? bars.map((bar) => {
        const { innerRadius, outerRadius } = radii(bar)
        const r = (innerRadius + outerRadius) / 2
        const room = open < Math.PI / 2 - 1e-6 ? r * Math.tan(open) - LABEL_GAP * 2 : nameRoom
        const text = fit(bar.data.name, Math.min(nameRoom, room), fontSize)
        return (
          text &&
          h(
            'text',
            {
              key: keyOf(bar.data),
              class: 'tc-radial-bar-label',
              x: round(cx + Math.sin(start) * r + side * LABEL_GAP),
              y: round(cy - Math.cos(start) * r),
              dy: '0.35em',
              'text-anchor': side < 0 ? 'end' : 'start',
            },
            text,
          )
        )
      })
    : []

  const axis = marks.map((mark) => {
    const angle = start + (sweep * mark) / max
    const x = Math.sin(angle)
    const y = -Math.cos(angle)
    const at = (r: number, unit: number) => round(unit * (outer + r))
    return h(
      'g',
      { key: mark },
      h('line', {
        class: 'tc-tick-line',
        x1: at(TICK, x),
        y1: at(TICK, y),
        x2: at(TICK * 2, x),
        y2: at(TICK * 2, y),
      }),
      h(
        'text',
        {
          class: 'tc-tick-label',
          x: at(TICK * 3, x),
          y: at(TICK * 3, y),
          // Away from the circle: above it at the top, below at the bottom, beside it elsewhere.
          dy: y < -0.5 ? '0' : y > 0.5 ? '0.75em' : '0.35em',
          'text-anchor': x > 0.3 ? 'start' : x < -0.3 ? 'end' : 'middle',
        },
        tickText(mark),
      ),
    )
  })

  const content = [
    // Bars sit in their own group: the entrance animation transforms it, not the translated parent.
    h(
      'g',
      { class: 'tc-radial-bar', style: `transform:translate(${cx}px,${cy}px)` },
      axis.length > 0 && h('g', { class: 'tc-radial-bar-axis', 'aria-hidden': 'true' }, axis),
      h('g', { class: 'tc-radial-bar-bars' }, groups),
    ),
    names.length > 0 && h('g', { class: 'tc-radial-bar-labels', 'aria-hidden': 'true' }, names),
  ]
  return { content, interaction }
}

function radialBarTable(options: RadialBarOptions, ctx: TableContext): DataTable {
  const value = numberCell(options.format, ctx)
  return {
    columns: ['', 'Value'],
    rows: visible(options, ctx.hidden).map((bar) => [bar.data.name, value(bar.data.value)]),
  }
}

/**
 * Radial bar: bars bent around a center, one inside the other, all on the
 * same scale, with the values of the scale around them and the name of each
 * bar where it starts. (For a share of a maximum of its own, see `gauge`.)
 *
 * ```ts
 * new Chart('#el', {
 *   type: radialBar,
 *   data: [
 *     { name: 'Email', value: 76 },
 *     { name: 'Social', value: 54 },
 *   ],
 * })
 * ```
 */
export const radialBar: ChartType<RadialBarOptions> = {
  name: 'radial-bar',
  clean: cleanData(cleanItems),
  render: renderRadialBar,
  sweep: sweepArcs,
  // Names beside the bars need no legend.
  legend: (options) => (labelSide(options) ? [] : legendItems(options.data)),
  table: radialBarTable,
}
