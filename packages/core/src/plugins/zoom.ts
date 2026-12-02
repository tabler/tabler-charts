import { finite } from '../charts/clean.ts'
import { categoryCount, viewRange, type Zoomable, type ZoomOptions } from '../charts/view.ts'
import { toChartPoint } from '../interaction.ts'
import type { Rect } from '../layout.ts'
import type { ChartPlugin } from '../plugin.ts'

type Point = [number, number]

/** The chart types whose categories can be zoomed. */
const TYPES = new Set(['line', 'area', 'bar', 'candlestick'])
/** One step of a button or a key. */
const ZOOM_STEP = 2
/** How much one unit of wheel movement magnifies; a pinch on a trackpad comes with `ctrlKey` and smaller numbers. */
const WHEEL_SPEED = 0.002
const WHEEL_SPEED_PINCH = 0.01
/** How far a pointer has to move, in pixels, before a press becomes a drag and stops being a click. */
const DRAG_THRESHOLD = 4
const SVG_NS = 'http://www.w3.org/2000/svg'
const BUTTONS = [
  ['in', 'Zoom in', 'M12 5v14M5 12h14'],
  ['out', 'Zoom out', 'M5 12h14'],
  [
    'reset',
    'Reset zoom',
    'M20 11a8.1 8.1 0 0 0-15.5-2M4 5v4h4M4 13a8.1 8.1 0 0 0 15.5 2M20 19v-4h-4',
  ],
] as const

/** A press on the plot: where it started, what was shown then, and what it does. */
interface Press {
  from: Point
  range: [number, number]
  pan: boolean
}

/**
 * Zoom along the categories of line, area, bar and candlestick charts
 * (`zoom: true`): the wheel and a pinch magnify around the pointer, a drag
 * over the plot picks the range to show, the buttons and the `+`, `-` and
 * `0` keys zoom in, out and back to everything, and Shift with a drag, the
 * wheel or an arrow key moves the range. It keeps no state: the range shown
 * lives in the `view` option, which the chart types cut their data to.
 * `@tabler/charts/zoom` registers it; the `zoom()` plugin installs it.
 */
export const installZoom: ChartPlugin['install'] = (chart) => {
  const host = chart.element
  if (typeof host.addEventListener !== 'function') return {}
  const doc = host.ownerDocument
  const config = () => chart.config as unknown as Zoomable & { data: never }
  const on = () => TYPES.has(chart.config.type.name) && !!config().zoom
  const options = (): ZoomOptions => {
    const { zoom } = config()
    return typeof zoom === 'object' ? zoom : {}
  }
  const count = () => categoryCount(config().data)
  const range = () => viewRange(config().view, count())
  /** The fewest categories shown, less one: the smallest distance from start to end. */
  const least = () => Math.max(0, Math.min(count(), Math.round(finite(options().min) ?? 2)) - 1)
  const svg = () => host.querySelector(':scope > svg.tc-chart')
  /**
   * The range the chart was last drawn with. Its hits count from there,
   * and a few events can come before the next range is drawn.
   */
  let drawn: [number, number] = [0, 0]
  /** The plot area and the direction of its categories, in chart pixels. */
  const plot = ():
    | { area: Rect; vertical: boolean; reversed: boolean; step: number }
    | undefined => {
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
    return { area: hit.area, vertical, reversed: !!interaction.reversed, step }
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
  /** The index, in the whole data, of the category at a point of the plot. */
  const indexAt = ([x, y]: Point): number | undefined => {
    const hit = chart.interaction?.hitTest(x, y)
    return hit ? drawn[0] + hit.index : undefined
  }

  /**
   * The range as fractions of categories, with the whole categories it
   * stands for: small steps of the wheel add up instead of rounding away.
   */
  let fine: { a: number; b: number; start: number; end: number } | undefined
  const edges = (): Point => {
    const [start, end] = range()
    if (fine?.start !== start || fine.end !== end) fine = { a: start, b: end, start, end }
    return [fine.a, fine.b]
  }
  /** Shows the categories from `a` to `b`, kept within the data and the smallest range. */
  const show = (a: number, b: number): boolean => {
    const last = Math.max(0, count() - 1)
    const size = Math.min(last, Math.max(least(), b - a))
    // A range that had to grow or shrink keeps its middle.
    a += (b - a - size) / 2
    a = Math.min(last - size, Math.max(0, a))
    b = a + size
    let start = Math.round(a)
    let end = Math.round(b)
    if (end - start < least()) {
      end = Math.min(last, start + least())
      start = end - least()
    }
    const [was, wasEnd] = range()
    fine = { a, b, start, end }
    if (start === was && end === wasEnd) return false
    // Everything is no view at all, so data that grows later stays in sight.
    chart.update({ view: start === 0 && end === last ? undefined : { start, end } } as never)
    return true
  }
  /** Magnifies by a factor around a category, which stays where it is. */
  const zoomBy = (factor: number, anchor?: number): boolean => {
    const [a, b] = edges()
    // Without a pointer, around the category in focus, or else the middle.
    const active = chart.active
    const center = anchor ?? (active ? drawn[0] + active.index : (a + b) / 2)
    return show(center - (center - a) / factor, center + (b - center) / factor)
  }
  const panBy = (categories: number): boolean => {
    const [a, b] = edges()
    const last = Math.max(0, count() - 1)
    const by = Math.min(last - b, Math.max(-a, categories))
    return show(a + by, b + by)
  }
  const reset = () => show(0, count() - 1)

  /** Pointers that are down on the plot, with where each was last seen. */
  const pointers = new Map<number, Point>()
  let press: Press | undefined
  /** Whether the pointers that are down have moved: the click that ends a drag is no click. */
  let dragged = false
  let selection: SVGRectElement | undefined
  let controls: HTMLElement | undefined
  const addedClass = !host.classList.contains('tc-container')

  const clearSelection = () => {
    selection?.remove()
    selection = undefined
  }
  /** The rectangle over the categories of a drag, across the plot. */
  const drawSelection = (from: Point, to: Point) => {
    const el = svg()
    const p = plot()
    if (!el || !p) return
    if (!selection) {
      selection = doc.createElementNS(SVG_NS, 'rect')
      selection.setAttribute('class', 'tc-zoom-selection')
    }
    if (selection.parentNode !== el) el.append(selection)
    const i = p.vertical ? 1 : 0
    const low = Math.min(from[i], to[i])
    const size = Math.abs(from[i] - to[i])
    const box = p.vertical
      ? { x: p.area.x, y: low, width: p.area.width, height: size }
      : { x: low, y: p.area.y, width: size, height: p.area.height }
    for (const [name, value] of Object.entries(box)) selection.setAttribute(name, `${value}`)
  }

  const onPointerEnd = (event: PointerEvent) => {
    const last = pointers.get(event.pointerId)
    pointers.delete(event.pointerId)
    if (press && !press.pan && dragged && last && event.type === 'pointerup') {
      const from = indexAt(press.from)
      const to = indexAt(last)
      if (from !== undefined && to !== undefined && from !== to)
        show(Math.min(from, to), Math.max(from, to))
    }
    if (pointers.size === 0) {
      press = undefined
      clearSelection()
      doc.removeEventListener('pointerup', onPointerEnd)
      doc.removeEventListener('pointercancel', onPointerEnd)
    }
  }
  const onPointerDown = (event: PointerEvent) => {
    if (!on() || !onPlot(event) || (event.pointerType === 'mouse' && event.button !== 0)) return
    const at = locate(event.clientX, event.clientY)?.at
    if (!at) return
    if (pointers.size === 0) {
      dragged = false
      press = { from: at, range: drawn, pan: event.shiftKey }
    } else {
      // A second finger: a pinch, not a range.
      press = undefined
      clearSelection()
    }
    pointers.set(event.pointerId, at)
    doc.addEventListener('pointerup', onPointerEnd)
    doc.addEventListener('pointercancel', onPointerEnd)
  }
  /** One pointer picks a range (or moves it, with Shift), two pinch. */
  const onPointerMove = (event: PointerEvent) => {
    const previous = pointers.get(event.pointerId)
    const now = locate(event.clientX, event.clientY)?.at
    const p = plot()
    if (!previous || !now || !p) return
    const i = p.vertical ? 1 : 0
    if (!dragged) {
      // A press that barely moves is a click: it reaches the chart as one.
      if (pointers.size === 1 && Math.abs(now[i] - previous[i]) < DRAG_THRESHOLD) return
      dragged = true
      // The chart keeps getting the moves of this pointer when it leaves
      // the plot. Capturing throws for a pointer made in a script.
      try {
        svg()?.setPointerCapture(event.pointerId)
      } catch {
        // The drag still works while the pointer stays over the chart.
      }
    }
    // The highlight and the tooltip stay out of a drag.
    event.stopPropagation()
    chart.clearHighlight()
    pointers.set(event.pointerId, now)
    if (pointers.size > 1) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1]
      if (!other) return
      const before = Math.abs(previous[i] - other[i])
      const after = Math.abs(now[i] - other[i])
      if (before > 0 && after > 0)
        zoomBy(after / before, indexAt([(now[0] + other[0]) / 2, (now[1] + other[1]) / 2]))
    } else if (press?.pan) {
      const [start, end] = press.range
      const moved = (now[i] - press.from[i]) / p.step
      const by = Math.round(p.reversed ? moved : -moved)
      const last = Math.max(0, count() - 1)
      const shift = Math.min(last - end, Math.max(-start, by))
      show(start + shift, end + shift)
    } else if (press) {
      drawSelection(press.from, now)
    }
  }
  const onWheel = (event: WheelEvent) => {
    if (!on() || options().wheel === false || !onPlot(event)) return
    const p = plot()
    const at = locate(event.clientX, event.clientY)?.at
    if (!p || !at) return
    const [a, b] = edges()
    const sideways = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)
    const delta = sideways ? event.deltaX || event.deltaY : event.deltaY
    const changed = sideways
      ? panBy((p.reversed ? -delta : delta) / p.step)
      : zoomBy(Math.exp(-delta * (event.ctrlKey ? WHEEL_SPEED_PINCH : WHEEL_SPEED)), indexAt(at))
    // At the end of the data, or with everything shown, the page scrolls on.
    const moved = fine && (fine.a !== a || fine.b !== b)
    if (changed || moved) event.preventDefault()
  }
  const onDoubleClick = (event: MouseEvent) => {
    if (on() && onPlot(event)) reset()
  }
  /** The click that ends a drag is not a click on the chart. */
  const onClickCapture = (event: MouseEvent) => {
    if (dragged) event.stopPropagation()
    dragged = false
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.target !== svg() || !on()) return
    const { key } = event
    const arrow = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
    if (key === '+' || key === '=') zoomBy(ZOOM_STEP)
    else if (key === '-') zoomBy(1 / ZOOM_STEP)
    else if (key === '0') reset()
    else if (event.shiftKey && arrow) panBy(plot()?.reversed ? -arrow : arrow)
    else return
    // (Shift with an arrow moves the range, not the highlight.)
    event.stopPropagation()
    event.preventDefault()
  }
  const onControl = (event: MouseEvent) => {
    const value = (event.target as Element).closest('button')?.value
    if (value === 'reset') reset()
    else if (value) zoomBy(value === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP)
  }

  // Moves and keys are taken on their way down, so a drag never reaches
  // the highlight and Shift with an arrow never moves it.
  host.addEventListener('pointermove', onPointerMove, true)
  host.addEventListener('click', onClickCapture, true)
  host.addEventListener('keydown', onKey, true)
  host.addEventListener('pointerdown', onPointerDown)
  // (Not passive: the wheel must be kept from scrolling the page.)
  host.addEventListener('wheel', onWheel, { passive: false })
  host.addEventListener('dblclick', onDoubleClick)

  /** The zoom buttons, laid over a corner of the chart. */
  const renderControls = () => {
    if (!on() || options().controls === false) {
      controls?.remove()
      controls = undefined
      return
    }
    if (!controls) {
      controls = doc.createElement('div')
      controls.className = 'tc-zoom'
      for (const [value, , d] of BUTTONS) {
        const button = doc.createElement('button')
        button.type = 'button'
        button.className = 'tc-download-toggle'
        button.value = value
        const icon = doc.createElementNS(SVG_NS, 'svg')
        icon.setAttribute('viewBox', '0 0 24 24')
        icon.setAttribute('width', '16')
        icon.setAttribute('height', '16')
        icon.setAttribute('aria-hidden', 'true')
        const path = doc.createElementNS(SVG_NS, 'path')
        path.setAttribute('d', d)
        icon.append(path)
        button.append(icon)
        controls.append(button)
      }
      controls.addEventListener('click', onControl)
      host.classList.add('tc-container')
    }
    if (!controls.isConnected) host.append(controls)
    controls.dir = chart.rtl ? 'rtl' : ''
    const [start, end] = range()
    const whole = start === 0 && end >= count() - 1
    const disabled = { in: end - start <= least(), out: whole, reset: whole }
    const labels = options().labels
    for (const [i, button] of [...controls.querySelectorAll('button')].entries()) {
      const [value, name] = BUTTONS[i] as (typeof BUTTONS)[number]
      button.setAttribute('aria-label', labels?.[value] ?? name)
      button.disabled = disabled[value]
    }
  }

  return {
    // The stylesheet leaves the page only the scroll across the
    // categories, so a finger can drag along them.
    svgAttrs: () => (on() ? { 'data-zoom-axis': plot()?.vertical ? 'y' : 'x' } : undefined),
    afterRender() {
      // (Other chart types have data of other shapes.)
      if (on()) drawn = range()
      // A render in the middle of a drag takes the rectangle out with the old content.
      if (selection) svg()?.append(selection)
      renderControls()
    },
    destroy() {
      host.removeEventListener('pointermove', onPointerMove, true)
      host.removeEventListener('click', onClickCapture, true)
      host.removeEventListener('keydown', onKey, true)
      host.removeEventListener('pointerdown', onPointerDown)
      host.removeEventListener('wheel', onWheel)
      host.removeEventListener('dblclick', onDoubleClick)
      doc.removeEventListener('pointerup', onPointerEnd)
      doc.removeEventListener('pointercancel', onPointerEnd)
      clearSelection()
      controls?.remove()
      if (controls && addedClass) host.classList.remove('tc-container')
    },
  }
}
