import type { Chart } from '../chart.ts'
import { viewRange } from '../charts/view.ts'
import { type Insets, insets } from '../layout.ts'
import type { ChartPlugin } from '../plugin.ts'
import { cancel, run, schedule } from '../scheduler.ts'
import { gestures } from './gestures.ts'
import { chartGroups } from './groups.ts'
import { onKeys } from './keys.ts'
import { type Point, plotTools, SVG_NS, TYPES } from './plot.ts'
import {
  configOf,
  countOf,
  isBrush,
  isChosen,
  isTimed,
  labelKeys,
  least,
  type Range,
  rangeKey,
  rangeOf,
  setRange,
  whole,
} from './range.ts'

/** The charts of each `sync` group that can pass a range on. */
const groups = /* @__PURE__ */ chartGroups()

/** Whether the categories of a chart run along y; `undefined` before it has a plot. */
const flow = (chart: Chart<object>) => plotTools(chart).plot()?.vertical
/** Whether a chart takes part: every zoomable chart, but a brush with `align: false`. */
const aligns = (chart: Chart<object>) => {
  const { brush } = configOf(chart)
  return TYPES.has(chart.config.type.name) && !(typeof brush === 'object' && brush.align === false)
}
/** The space added around the plot of each chart, so that it lines up with the others of its group. */
const margins = /* @__PURE__ */ new WeakMap<Chart<object>, Insets>()
const SIDES = ['top', 'right', 'bottom', 'left'] as const
/** The sides of a plot along its categories, where they start and where they end. */
const sidesOf = (vertical: boolean) =>
  vertical ? (['top', 'bottom'] as const) : (['left', 'right'] as const)
/** The space before and after the plot of a chart along its categories, without what was added. */
function natural(chart: Chart<object>, vertical: boolean): number[] {
  const area = plotTools(chart).plot()?.area
  if (!area) return [0, 0]
  const { width, height } = chart.size
  const spaces = vertical
    ? [area.y, height - area.y - area.height]
    : [area.x, width - area.x - area.width]
  const added = margins.get(chart)
  return sidesOf(vertical).map((side, i) => (spaces[i] as number) - (added?.[side] ?? 0))
}

/** The space to add around the plot of a chart: up to the widest on each side, as long as the group has a brush. */
function marginOf(chart: Chart<object>, members: readonly Chart<object>[]): Insets {
  const margin = insets(0)
  const vertical = aligns(chart) ? flow(chart) : undefined
  if (vertical === undefined) return margin
  const all = members.filter((other) => aligns(other) && flow(other) === vertical)
  if (!all.some(isBrush)) return margin
  const mine = natural(chart, vertical)
  const spaces = all.map((other) => natural(other, vertical))
  sidesOf(vertical).forEach((side, i) => {
    margin[side] = Math.max(...spaces.map((space) => space[i] as number)) - (mine[i] as number)
  })
  return margin
}

/** Charts drawn since the groups were last lined up, with how to find the others of their group. */
const drawn = /* @__PURE__ */ new Map<Chart<object>, () => Chart<object>[]>()
let aligning = false

/**
 * Lines up the plots of the groups something was drawn in. What has to move
 * is drawn again at once, so no frame shows it out of line.
 */
function align(): void {
  cancel(drawn)
  const groups = [...drawn.values()]
  drawn.clear()
  aligning = true
  try {
    for (const group of groups) {
      // More room at the sides can move the labels below, which takes another look.
      for (let pass = 0; pass < 3; pass++) {
        const members = group()
        // All are measured as drawn before any of them moves.
        const next = members.map((chart) => marginOf(chart, members))
        const moved = members.filter((chart, i) => {
          const [to, now] = [next[i] as Insets, margins.get(chart) ?? insets(0)]
          const moves = SIDES.some((side) => Math.abs(to[side] - now[side]) >= 0.5)
          if (moves) margins.set(chart, to)
          return moves
        })
        if (!moved.length) break
        for (const chart of moved) run(() => chart.render())
      }
    }
  } finally {
    aligning = false
  }
}

/**
 * Lines up the group of a chart once the others of this frame are drawn: at
 * the end of `flush()`, or of the script that created the chart.
 */
function alignSoon(chart: Chart<object>, group: () => Chart<object>[]): void {
  if (aligning) return
  drawn.set(chart, group)
  schedule(drawn, align)
  queueMicrotask(() => {
    if (drawn.size) align()
  })
}

/**
 * The range each chart last passed on or was given, so that only a range
 * that changed is passed on, and never back to where it came from.
 */
const passed = /* @__PURE__ */ new WeakMap<Chart<object>, string>()
const rangeText = (chart: Chart<object>) => `${rangeKey(chart)} ${rangeOf(chart)}`

/** Sets the range of a chart, when it is not the one it has. */
function give(chart: Chart<object>, range: Range, chose?: boolean): void {
  if (`${range}` !== `${rangeOf(chart)}`) setRange(chart, range, chose)
}

/** The range of `from` in the categories of `to`: the same labels, or else the same indexes. */
function mapRange(from: Chart<object>, to: Chart<object>, range: Range): Range | undefined {
  if (whole(from, range)) return undefined
  // Between two time axes the time counts, not how it is written.
  const timed = isTimed(from) && isTimed(to)
  const source = labelKeys(from, timed)
  const target = labelKeys(to, timed)
  const at = (index: number) => {
    const found = target.indexOf(source[index] as string | number)
    return found < 0 ? index : found
  }
  return viewRange({ start: at(range[0]), end: at(range[1]) }, target.length)
}

/** What a press on a brush does: move the range, move one of its ends, or draw a new one. */
interface Press {
  from: Point
  range: Range
  /** The end that follows the pointer (`0` the start, `1` the end), all of it, or a new range. */
  mode: 0 | 1 | 'move' | 'new'
  /** The category a new range starts at. */
  index: number
}

/**
 * The brush (`brush: true`): a chart that shows all its data with a range
 * marked on it. Dragging the range moves it, dragging one of its ends
 * resizes it, dragging elsewhere draws a new one, a double click (or `0`)
 * marks everything, and Shift with an arrow key moves it by one category.
 * Charts in the same `sync` group take the range as their `view`, and a
 * chart of the group that is zoomed moves the range of the brush. Like the
 * zoom it keeps no state: the range lives in the `selection` option.
 */
export const installBrush: ChartPlugin['install'] = (chart) => {
  const host = chart.element
  if (typeof host.addEventListener !== 'function') return {}
  const doc = host.ownerDocument
  const { svg, plot, locate, onPlot } = plotTools(chart)
  const cartesian = () => TYPES.has(chart.config.type.name)
  const on = () => cartesian() && isBrush(chart)
  /** Marks the categories from `start` to `end`, kept within the data and the smallest range. */
  const mark = (start: number, end: number) => {
    const last = Math.max(0, countOf(chart) - 1)
    const size = Math.min(last, Math.max(least(chart), end - start))
    const from = Math.min(last - size, Math.max(0, start))
    give(chart, [from, from + size])
  }

  // -- The group: ranges passed between a brush and the charts it drives -------

  const group = groups(chart)
  /** Gives a range that changed to the other side: a brush to the charts, a chart to the brushes. */
  const pass = () => {
    group.join(cartesian() ? configOf(chart).sync : undefined)
    const members = group.charts()
    if (!members.length) return
    const range = rangeOf(chart)
    const key = rangeText(chart)
    const first = !passed.has(chart)
    if (key === passed.get(chart)) return
    passed.set(chart, key)
    const others = members.filter((other) => isBrush(other) !== isBrush(chart))
    if (first && whole(chart, range)) {
      // A chart that starts with everything has nothing to say: it takes the
      // range the other side already has.
      for (const other of others) {
        const given = mapRange(other, chart, rangeOf(other))
        if (given) return give(chart, given, isChosen(other))
      }
      return
    }
    for (const other of others) {
      give(other, mapRange(chart, other, range) ?? [0, countOf(other) - 1], isChosen(chart))
      // What a chart was given is not news to pass back. A brush passes it on,
      // to the other charts it drives.
      if (!isBrush(other)) passed.set(other, rangeText(other))
    }
  }

  // -- The mark and its two ends, drawn over the plot ---------------------------

  let nodes: [SVGGElement, SVGRectElement, SVGRectElement, SVGRectElement] | undefined
  const clearMark = () => {
    nodes?.[0].remove()
    nodes = undefined
  }
  const drawMark = () => {
    const el = svg()
    const p = plot()
    if (!on() || !el || !p) {
      clearMark()
      return
    }
    if (!nodes) {
      const rect = (name: string) => {
        const node = doc.createElementNS(SVG_NS, 'rect')
        node.setAttribute('class', name)
        return node
      }
      const g = doc.createElementNS(SVG_NS, 'g')
      g.setAttribute('class', 'tc-brush')
      nodes = [g, rect('tc-brush-selection'), rect('tc-brush-handle'), rect('tc-brush-handle')]
      g.append(nodes[1], nodes[2], nodes[3])
    }
    // (A render takes the nodes out with the old content.)
    if (nodes[0].parentNode !== el) el.append(nodes[0])
    const [start, end] = rangeOf(chart)
    const low = p.vertical ? p.area.y : p.area.x
    const length = p.vertical ? p.area.height : p.area.width
    const within = (value: number) => Math.min(low + length, Math.max(low, value))
    // Half a step past the first and the last category, kept on the plot.
    const a = p.at(start) ?? low
    const b = p.at(end) ?? low + length
    const from = within(Math.min(a, b) - p.step / 2)
    const to = within(Math.max(a, b) + p.step / 2)
    const box = (node: SVGRectElement, at: number, size: number) => {
      const attrs = p.vertical
        ? { x: p.area.x, y: at, width: p.area.width, height: size }
        : { x: at, y: p.area.y, width: size, height: p.area.height }
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, `${value}`)
    }
    box(nodes[1], from, to - from)
    // The ends: the one at the start of the data first, wherever it is drawn.
    const ends = a <= b ? [from, to] : [to, from]
    box(nodes[2], (ends[0] as number) - 3, 6)
    box(nodes[3], (ends[1] as number) - 3, 6)
  }

  // -- Input ---------------------------------------------------------------------

  let press: Press | undefined

  const indexAt = ([x, y]: Point) => chart.interaction?.hitTest(x, y)?.index
  const drags = gestures(chart, {
    at: (event) => locate(event.clientX, event.clientY)?.at,
    distance(a, b) {
      const i = plot()?.vertical ? 1 : 0
      return Math.abs(a[i] - b[i])
    },
    press(at, event) {
      const index = on() && onPlot(event) ? indexAt(at) : undefined
      if (index === undefined) return false
      const { target } = event
      const mode =
        target === nodes?.[2]
          ? 0
          : target === nodes?.[3]
            ? 1
            : target === nodes?.[1]
              ? 'move'
              : 'new'
      press = { from: at, range: rangeOf(chart), mode, index }
      return true
    },
    drag(now) {
      const p = plot()
      if (!press || !p) return
      const i = p.vertical ? 1 : 0
      const [start, end] = press.range
      const index = indexAt(now)
      if (press.mode === 'move') {
        const moved = (now[i] - press.from[i]) / p.step
        const by = Math.round(p.reversed ? -moved : moved)
        const last = Math.max(0, countOf(chart) - 1)
        const shift = Math.min(last - end, Math.max(-start, by))
        mark(start + shift, end + shift)
      } else if (index === undefined) {
        return
      } else if (press.mode === 'new') {
        mark(Math.min(press.index, index), Math.max(press.index, index))
      } else if (press.mode === 0) {
        mark(Math.min(index, end - least(chart)), end)
      } else {
        mark(start, Math.max(index, start + least(chart)))
      }
    },
    end() {
      press = undefined
    },
  })
  const onDoubleClick = (event: MouseEvent) => {
    if (on() && onPlot(event)) mark(0, countOf(chart) - 1)
  }
  const onKey = ({ key, shiftKey, target }: KeyboardEvent): boolean => {
    if (target !== svg() || !on()) return false
    const arrow = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
    const [start, end] = rangeOf(chart)
    if (key === '0') mark(0, countOf(chart) - 1)
    else if (shiftKey && arrow) {
      const by = plot()?.reversed ? -arrow : arrow
      const last = Math.max(0, countOf(chart) - 1)
      const shift = Math.min(last - end, Math.max(-start, by))
      mark(start + shift, end + shift)
    } else return false
    return true
  }

  // Keys are taken first, so Shift with an arrow moves the range, not the highlight.
  const offKeys = onKeys(host, onKey, true)
  host.addEventListener('dblclick', onDoubleClick)

  /** The charts whose plots start and end together: the group, or this one alone. */
  const together = () => {
    const members = group.charts()
    return members.length ? members : [chart]
  }

  return {
    margin: () => margins.get(chart),
    svgAttrs: () => (on() ? { 'data-zoom-axis': plot()?.vertical ? 'y' : 'x' } : undefined),
    afterRender() {
      drawMark()
      pass()
      // The plots of the group follow each other, whichever chart was drawn.
      alignSoon(chart, together)
    },
    destroy() {
      drags.destroy()
      offKeys()
      host.removeEventListener('dblclick', onDoubleClick)
      clearMark()
      const rest = group.charts().filter((other) => other !== chart)
      group.leave()
      // Without this chart the others may have nothing left to line up with.
      drawn.delete(chart)
      if (rest[0]) alignSoon(rest[0], () => rest)
    },
  }
}
