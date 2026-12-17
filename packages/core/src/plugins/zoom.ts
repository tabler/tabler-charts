import type { ZoomOptions } from '../charts/view.ts'
import type { ChartPlugin } from '../plugin.ts'
import { useContainer } from './container.ts'
import { gestures } from './gestures.ts'
import { onKeys } from './keys.ts'
import { type Plot, type Point, plotTools, SVG_NS } from './plot.ts'
import { configOf, countOf, isBrush, least, rangeOf, setRange, TYPES } from './range.ts'
import type { Slid } from './slide.ts'

/** One step of a button or a key. */
const ZOOM_STEP = 2
/** How much one unit of wheel movement magnifies; a pinch on a trackpad comes with `ctrlKey` and smaller numbers. */
const WHEEL_SPEED = 0.002
const WHEEL_SPEED_PINCH = 0.01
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
  /** The plot then: it has another scale once the range moves. */
  plot: Plot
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
  // (A chart that is a brush shows everything: it is not zoomed itself.)
  const on = () => TYPES.has(chart.config.type.name) && !!configOf(chart).zoom && !isBrush(chart)
  const options = (): ZoomOptions => {
    const { zoom } = configOf(chart)
    return typeof zoom === 'object' ? zoom : {}
  }
  const count = () => countOf(chart)
  const range = () => rangeOf(chart)
  const { svg, plot, locate, onPlot } = plotTools(chart)
  /**
   * The range the chart was last drawn with. Its hits count from there,
   * and a few events can come before the next range is drawn.
   */
  let drawn: [number, number] = [0, 0]
  /** The index, in the whole data, of the category at a point of the plot. */
  const indexAt = ([x, y]: Point): number | undefined => {
    const hit = chart.interaction?.hitTest(x, y)
    return hit ? drawn[0] + hit.index : undefined
  }

  /**
   * The range as fractions of categories, with the whole categories it
   * stands for: small steps of the wheel add up instead of rounding away.
   */
  let fine: Slid | undefined
  const edges = (): Point => {
    const [start, end] = range()
    if (fine?.start !== start || fine.end !== end) fine = { a: start, b: end, start, end }
    return [fine.a, fine.b]
  }
  const set = (next: Slid): boolean => {
    const [start, end] = range()
    fine = next
    if (next.start === start && next.end === end) return false
    setRange(chart, [next.start, next.end])
    return true
  }
  /** Shows the categories from `a` to `b`, kept within the data and the smallest range. */
  const show = (a: number, b: number): boolean => {
    const last = Math.max(0, count() - 1)
    const size = Math.min(last, Math.max(least(chart), b - a))
    // A range that had to grow or shrink keeps its middle.
    a += (b - a - size) / 2
    a = Math.min(last - size, Math.max(0, a))
    b = a + size
    let start = Math.round(a)
    let end = Math.round(b)
    if (end - start < least(chart)) {
      end = Math.min(last, start + least(chart))
      start = end - least(chart)
    }
    return set({ a, b, start, end })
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

  let press: Press | undefined
  let selection: SVGRectElement | undefined
  let controls: HTMLElement | undefined
  let release: (() => void) | undefined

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

  /** Two fingers at work: how many categories were shown at first, and the one between the fingers. */
  let pinched: { size: number; anchor: number | undefined } | undefined
  /** One pointer picks a range (or moves it, with Shift), two pinch and move it. */
  const drags = gestures(chart, {
    at: (event) => locate(event.clientX, event.clientY)?.at,
    distance(a, b) {
      const i = plot()?.vertical ? 1 : 0
      return Math.abs(a[i] - b[i])
    },
    press(at, event, first) {
      if (!on() || !onPlot(event)) return false
      const p = plot()
      press = first && p ? { from: at, range: drawn, plot: p, pan: event.shiftKey } : undefined
      pinched = undefined
      clearSelection()
      return true
    },
    drag(now) {
      const p = plot()
      if (!press || !p) return
      if (!press.pan) {
        drawSelection(press.from, now)
        return
      }
      const i = p.vertical ? 1 : 0
      set(press.plot.slide(press.range, press.from[i] - now[i]))
    },
    pinch(factor, middle, previous) {
      const [a, b] = edges()
      const size = b - a || 1
      // (The category stays the same: what is drawn now can be a range behind.)
      pinched ??= { size, anchor: indexAt(previous) }
      zoomBy((size / pinched.size) * factor, pinched.anchor)
      const p = plot()
      const i = p?.vertical ? 1 : 0
      if (p) set(p.slide(edges(), previous[i] - middle[i]))
    },
    drop(at) {
      if (!press || press.pan) return
      const from = indexAt(press.from)
      const to = indexAt(at)
      if (from !== undefined && to !== undefined && from !== to)
        show(Math.min(from, to), Math.max(from, to))
    },
    end() {
      press = undefined
      clearSelection()
    },
  })
  const onWheel = (event: WheelEvent) => {
    if (!on() || options().wheel === false || !onPlot(event)) return
    const p = plot()
    const at = locate(event.clientX, event.clientY)?.at
    if (!p || !at) return
    const [a, b] = edges()
    const sideways = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)
    const delta = sideways ? event.deltaX || event.deltaY : event.deltaY
    const changed = sideways
      ? set(p.slide([a, b], delta))
      : zoomBy(Math.exp(-delta * (event.ctrlKey ? WHEEL_SPEED_PINCH : WHEEL_SPEED)), indexAt(at))
    // At the end of the data, or with everything shown, the page scrolls on.
    const moved = fine && (fine.a !== a || fine.b !== b)
    if (changed || moved) event.preventDefault()
  }
  const onDoubleClick = (event: MouseEvent) => {
    if (on() && onPlot(event)) reset()
  }
  const onKey = ({ key, shiftKey, target }: KeyboardEvent): boolean => {
    if (target !== svg() || !on()) return false
    const arrow = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
    if (key === '+' || key === '=') zoomBy(ZOOM_STEP)
    else if (key === '-') zoomBy(1 / ZOOM_STEP)
    else if (key === '0') reset()
    else if (shiftKey && arrow) panBy(plot()?.reversed ? -arrow : arrow)
    else return false
    return true
  }
  const onControl = (event: MouseEvent) => {
    const value = (event.target as Element).closest('button')?.value
    if (value === 'reset') reset()
    else if (value) zoomBy(value === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP)
  }

  // Keys are taken first, so Shift with an arrow moves the range, not the highlight.
  const offKeys = onKeys(host, onKey, true)
  // (Not passive: the wheel must be kept from scrolling the page.)
  host.addEventListener('wheel', onWheel, { passive: false })
  host.addEventListener('dblclick', onDoubleClick)

  const removeControls = () => {
    if (!controls) return
    controls.remove()
    controls = undefined
    release?.()
  }
  /** The zoom buttons, laid over a corner of the chart. */
  const renderControls = () => {
    if (!on() || options().controls === false) {
      removeControls()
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
      release = useContainer(host)
    }
    if (!controls.isConnected) host.append(controls)
    controls.dir = chart.rtl ? 'rtl' : ''
    const [start, end] = range()
    const whole = start === 0 && end >= count() - 1
    const disabled = { in: end - start <= least(chart), out: whole, reset: whole }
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
      drags.destroy()
      offKeys()
      host.removeEventListener('wheel', onWheel)
      host.removeEventListener('dblclick', onDoubleClick)
      clearSelection()
      removeControls()
    },
  }
}
