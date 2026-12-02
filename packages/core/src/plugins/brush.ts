import type { Chart } from '../chart.ts'
import { type CartesianData, labelKey, resolveLabels } from '../charts/cartesian.ts'
import { finite } from '../charts/clean.ts'
import { categoryCount, type ViewWindow, viewRange, type Zoomable } from '../charts/view.ts'
import { type InsetsInput, insets } from '../layout.ts'
import type { ChartPlugin } from '../plugin.ts'
import { DRAG_THRESHOLD, type Point, plotTools, SVG_NS, TYPES } from './plot.ts'

type Range = [number, number]
type Config = Zoomable & {
  data: CartesianData | readonly { x: never }[]
  sync?: string
  padding?: InsetsInput
}

/** The charts of each `sync` group that can pass a range on. */
const groups = /* @__PURE__ */ new Map<string, Set<Chart<object>>>()

const configOf = (chart: Chart<object>) => chart.config as unknown as Config
const isBrush = (chart: Chart<object>) => !!configOf(chart).brush
/** The option a chart keeps its range in: the mark of a brush, the view of any other chart. */
const rangeKey = (chart: Chart<object>) => (isBrush(chart) ? 'selection' : 'view')
const countOf = (chart: Chart<object>) => categoryCount(configOf(chart).data)
const rangeOf = (chart: Chart<object>): Range =>
  viewRange(configOf(chart)[rangeKey(chart)], countOf(chart))
const whole = (chart: Chart<object>, [start, end]: Range) =>
  start === 0 && end >= countOf(chart) - 1

/** How each chart of a group with a brush lines its plot up with the others. */
const aligners = /* @__PURE__ */ new WeakMap<Chart<object>, (drawn?: boolean) => void>()
/** What that adds to the padding of a chart, before and after its plot. */
const extra = /* @__PURE__ */ new WeakMap<Chart<object>, number[]>()
/** Whether the categories of a chart run along y; `undefined` before it has a plot. */
const flow = (chart: Chart<object>) => plotTools(chart).plot()?.vertical
/** Whether a chart takes part: every zoomable chart, but a brush with `align: false`. */
const aligns = (chart: Chart<object>) => {
  const { brush } = configOf(chart)
  return TYPES.has(chart.config.type.name) && !(typeof brush === 'object' && brush.align === false)
}
/** The space before and after the plot of a chart along its categories, without what was added. */
function natural(chart: Chart<object>, vertical: boolean): number[] | undefined {
  const area = plotTools(chart).plot()?.area
  if (!area) return undefined
  const { width, height } = chart.size
  const spaces = vertical
    ? [area.y, height - area.y - area.height]
    : [area.x, width - area.x - area.width]
  return spaces.map((space, i) => space - (extra.get(chart)?.[i] ?? 0))
}

/**
 * The range each chart last passed on or was given, so that only a range
 * that changed is passed on, and never back to where it came from.
 */
const passed = /* @__PURE__ */ new WeakMap<Chart<object>, string>()
const rangeText = (chart: Chart<object>) => `${rangeKey(chart)} ${rangeOf(chart)}`

/** The keys of a chart's labels, in order, once per data. */
const keys = /* @__PURE__ */ new WeakMap<object, (string | number)[]>()
function labelKeys(chart: Chart<object>): (string | number)[] {
  const { data } = configOf(chart)
  let list = keys.get(data)
  if (!list) {
    const labels = Array.isArray(data)
      ? data.map((candle) => candle.x)
      : resolveLabels(data as CartesianData)
    list = labels.map(labelKey)
    keys.set(data, list)
  }
  return list
}

/** Sets the range of a chart, when it is not the one it has. */
function setRange(chart: Chart<object>, [start, end]: Range): void {
  const [was, wasEnd] = rangeOf(chart)
  if (start === was && end === wasEnd) return
  // Everything is no range at all, so data that grows later stays in it.
  const range: ViewWindow | undefined = whole(chart, [start, end]) ? undefined : { start, end }
  chart.update({ [rangeKey(chart)]: range } as never)
}

/** The range of `from` in the categories of `to`: the same labels, or else the same indexes. */
function mapRange(from: Chart<object>, to: Chart<object>, range: Range): Range | undefined {
  if (whole(from, range)) return undefined
  const source = labelKeys(from)
  const target = labelKeys(to)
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
  const least = () => {
    const { brush } = configOf(chart)
    const min = typeof brush === 'object' ? finite(brush.min) : null
    return Math.max(0, Math.min(countOf(chart), Math.round(min ?? 2)) - 1)
  }
  /** Marks the categories from `start` to `end`, kept within the data and the smallest range. */
  const mark = (start: number, end: number) => {
    const last = Math.max(0, countOf(chart) - 1)
    const size = Math.min(last, Math.max(least(), end - start))
    const from = Math.min(last - size, Math.max(0, start))
    setRange(chart, [from, from + size])
  }

  // -- The group: ranges passed between a brush and the charts it drives -------

  let group: Set<Chart<object>> | undefined
  let joined: string | undefined
  const leave = () => {
    group?.delete(chart)
    if (joined && group?.size === 0 && groups.get(joined) === group) groups.delete(joined)
    group = undefined
  }
  const join = () => {
    const name = cartesian() ? configOf(chart).sync : undefined
    if (name === joined && group) return
    leave()
    joined = name
    if (!name) return
    group = groups.get(name) ?? new Set()
    group.add(chart)
    groups.set(name, group)
  }
  /** Gives a range that changed to the other side: a brush to the charts, a chart to the brushes. */
  const pass = () => {
    join()
    if (!group) return
    const range = rangeOf(chart)
    const key = rangeText(chart)
    const first = !passed.has(chart)
    if (key === passed.get(chart)) return
    passed.set(chart, key)
    const others = [...group].filter((other) => isBrush(other) !== isBrush(chart))
    if (first && whole(chart, range)) {
      // A chart that starts with everything has nothing to say: it takes the
      // range the other side already has.
      for (const other of others) {
        const given = mapRange(other, chart, rangeOf(other))
        if (given) return setRange(chart, given)
      }
      return
    }
    for (const other of others) {
      setRange(other, mapRange(chart, other, range) ?? [0, countOf(other) - 1])
      // What a chart was given is not news to pass back. A brush passes it on,
      // to the other charts it drives.
      if (!isBrush(other)) passed.set(other, rangeText(other))
    }
  }

  // -- The plots of a brush and its charts start and end together -----------------

  /** The padding the chart was given, and the one set here in its place. */
  let own = configOf(chart).padding
  let given = own
  /** What the padding set here adds, until the chart is drawn with it. */
  let pending: number[] | undefined
  const align = (drawn?: boolean) => {
    const changed = configOf(chart).padding !== given
    // What is measured is the chart as drawn: a chart waits for its own render.
    if (!drawn && (pending || changed)) return
    if (changed) {
      own = configOf(chart).padding
      given = own
      extra.delete(chart)
    } else if (pending) extra.set(chart, pending)
    pending = undefined
    const added = extra.get(chart) ?? [0, 0]
    const vertical = aligns(chart) ? plot()?.vertical : undefined
    let next = [0, 0]
    if (vertical !== undefined && group) {
      // The widest space of the group on each side, as long as it has a brush.
      const all = [...group].filter((other) => aligns(other) && flow(other) === vertical)
      const mine = natural(chart, vertical)
      if (mine && all.some(isBrush)) {
        const spaces = all.map((other) => natural(other, vertical))
        next = mine.map((space, i) =>
          Math.max(0, ...spaces.map((other) => (other ? (other[i] as number) - space : 0))),
        )
      }
    }
    if (next.every((space, i) => Math.abs(space - (added[i] as number)) < 0.5)) return
    pending = next
    const base = insets(own)
    const [a, b] = vertical ? (['top', 'bottom'] as const) : (['left', 'right'] as const)
    given = next.some(Boolean)
      ? { ...base, [a]: base[a] + (next[0] as number), [b]: base[b] + (next[1] as number) }
      : own
    chart.update({ padding: given } as never)
  }
  aligners.set(chart, align)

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
  let pointer: number | undefined
  /** Whether the pointer that is down has moved: the click that ends a drag is no click. */
  let dragged = false

  const indexAt = ([x, y]: Point) => chart.interaction?.hitTest(x, y)?.index
  const onPointerEnd = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    press = undefined
    pointer = undefined
    doc.removeEventListener('pointerup', onPointerEnd)
    doc.removeEventListener('pointercancel', onPointerEnd)
  }
  const onPointerDown = (event: PointerEvent) => {
    if (!on() || press || !onPlot(event)) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const at = locate(event.clientX, event.clientY)?.at
    const index = at && indexAt(at)
    if (!at || index === undefined) return
    const target = event.target as Element
    const mode =
      target === nodes?.[2] ? 0 : target === nodes?.[3] ? 1 : target === nodes?.[1] ? 'move' : 'new'
    press = { from: at, range: rangeOf(chart), mode, index }
    pointer = event.pointerId
    dragged = false
    doc.addEventListener('pointerup', onPointerEnd)
    doc.addEventListener('pointercancel', onPointerEnd)
  }
  const onPointerMove = (event: PointerEvent) => {
    const p = plot()
    const now = press && event.pointerId === pointer && locate(event.clientX, event.clientY)?.at
    if (!press || !now || !p) return
    const i = p.vertical ? 1 : 0
    if (!dragged) {
      // A press that barely moves is a click: it reaches the chart as one.
      if (Math.abs(now[i] - press.from[i]) < DRAG_THRESHOLD) return
      dragged = true
      // The chart keeps getting the moves of this pointer when it leaves the
      // plot. Capturing throws for a pointer made in a script.
      try {
        svg()?.setPointerCapture(event.pointerId)
      } catch {
        // The drag still works while the pointer stays over the chart.
      }
    }
    // The highlight and the tooltip stay out of a drag.
    event.stopPropagation()
    chart.clearHighlight()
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
      mark(Math.min(index, end - least()), end)
    } else {
      mark(start, Math.max(index, start + least()))
    }
  }
  /** The click that ends a drag is not a click on the chart. */
  const onClickCapture = (event: MouseEvent) => {
    if (dragged) event.stopPropagation()
    dragged = false
  }
  const onDoubleClick = (event: MouseEvent) => {
    if (on() && onPlot(event)) mark(0, countOf(chart) - 1)
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.target !== svg() || !on()) return
    const { key } = event
    const arrow = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
    const [start, end] = rangeOf(chart)
    if (key === '0') mark(0, countOf(chart) - 1)
    else if (event.shiftKey && arrow) {
      const by = plot()?.reversed ? -arrow : arrow
      const last = Math.max(0, countOf(chart) - 1)
      const shift = Math.min(last - end, Math.max(-start, by))
      mark(start + shift, end + shift)
    } else return
    // (Shift with an arrow moves the range, not the highlight.)
    event.stopPropagation()
    event.preventDefault()
  }

  // Moves and keys are taken on their way down, like the zoom's.
  host.addEventListener('pointermove', onPointerMove, true)
  host.addEventListener('click', onClickCapture, true)
  host.addEventListener('keydown', onKey, true)
  host.addEventListener('pointerdown', onPointerDown)
  host.addEventListener('dblclick', onDoubleClick)

  return {
    svgAttrs: () => (on() ? { 'data-zoom-axis': plot()?.vertical ? 'y' : 'x' } : undefined),
    afterRender() {
      drawMark()
      pass()
      // The plots of the group follow each other, whichever chart was drawn.
      for (const other of group ?? [chart]) aligners.get(other)?.(other === chart)
    },
    destroy() {
      host.removeEventListener('pointermove', onPointerMove, true)
      host.removeEventListener('click', onClickCapture, true)
      host.removeEventListener('keydown', onKey, true)
      host.removeEventListener('pointerdown', onPointerDown)
      host.removeEventListener('dblclick', onDoubleClick)
      doc.removeEventListener('pointerup', onPointerEnd)
      doc.removeEventListener('pointercancel', onPointerEnd)
      clearMark()
      const rest = group
      leave()
      // Without this chart the others may have nothing left to line up with.
      for (const other of rest ?? []) aligners.get(other)?.()
    },
  }
}
