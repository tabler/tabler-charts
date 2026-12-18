import type { MapHit, MapInteraction, MapOptions } from '../charts/map.ts'
import { fitView, type MapView } from '../charts/map-view.ts'
import { toChartPoint } from '../interaction.ts'
import type { ChartPlugin } from '../plugin.ts'
import { cancel, schedule } from '../scheduler.ts'
import { useContainer } from './container.ts'
import { gestures } from './gestures.ts'
import { onKeys } from './keys.ts'
import type { Point } from './plot.ts'

/** One step of a button, a key or a double click. */
const ZOOM_STEP = 2
const ZOOM_DURATION = 200
/**
 * How much one unit of wheel movement magnifies. A pinch on a trackpad comes
 * as a wheel event with `ctrlKey` and much smaller numbers.
 */
const WHEEL_SPEED = 0.002
const WHEEL_SPEED_PINCH = 0.01
const SVG_NS = 'http://www.w3.org/2000/svg'
const ICONS = ['M12 5v14M5 12h14', 'M5 12h14']

/**
 * What makes a map more than a picture: with `zoom` it is magnified with its
 * buttons, the wheel, a double click, a pinch or the `+`, `-` and `0` keys,
 * and dragged around, and the arrow keys bring the region they walk to into
 * sight; with `select` a click (or Enter) selects a region. The
 * `map` chart type brings it along, so it needs no import of its own; it
 * keeps no state, the view and the selection live in the options.
 */
export function mapInteraction(): ChartPlugin {
  const self: ChartPlugin = {
    name: 'map',
    install(chart) {
      const host = chart.element
      if (typeof host.addEventListener !== 'function') return {}
      const doc = host.ownerDocument
      const win = doc.defaultView
      const options = () => chart.config as unknown as MapOptions & { animate?: boolean }
      // The chart type that brought this plugin, under whatever name: not the next one,
      // whose config the chart may already have before it puts its own plugins in.
      const isMap = () => !!chart.config.type.plugins?.includes(self)
      const zoomOn = () => isMap() && !!options().zoom
      const layout = () => (chart.interaction as Partial<MapInteraction> | undefined)?.map
      const svg = () => host.querySelector(':scope > svg.tc-chart')
      /** Whether an event happened on the drawing, not on a control over it. */
      const onMap = (event: Event) =>
        (event.target as Element | null)?.closest?.('svg.tc-chart') === svg() && !!svg()

      let frame = 0
      let controls: HTMLElement | undefined
      let release: (() => void) | undefined

      const stop = () => win?.cancelAnimationFrame(frame)
      const current = (): MapView | undefined => {
        const l = layout()
        return l && fitView(options().view, l)
      }
      const setView = (view: MapView) => {
        const l = layout()
        if (l) chart.update({ view: fitView(view, l) } as never)
      }

      /** A point of the screen in chart pixels. */
      const toChart = (x: number, y: number): Point => {
        const el = svg()
        const { width, height } = chart.size
        const p = el ? toChartPoint(el, x, y, width, height) : { x: 0, y: 0 }
        return [p.x, p.y]
      }
      /** A point of the screen in the coordinates of the map. */
      const toMapPoint = (x: number, y: number): Point | null => {
        const l = layout()
        const view = current()
        if (!l || !view) return null
        const unit = l.k * view.scale
        const [cx, cy] = toChart(x, y)
        return [view.x + (cx - l.x) / unit, view.y + (cy - l.y) / unit]
      }

      /**
       * Moves to a view over a few frames. The corner and the size of the
       * view change at the same pace, which keeps the point being zoomed at in place.
       */
      const animateTo = (to: MapView) => {
        stop()
        const l = layout()
        const from = current()
        if (!l || !from) return
        const target = fitView(to, l)
        const still =
          options().animate === false ||
          !win?.requestAnimationFrame ||
          win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        if (still) {
          setView(target)
          return
        }
        const start = performance.now()
        const step = (now: number) => {
          const t = Math.min((now - start) / ZOOM_DURATION, 1)
          const eased = 1 - (1 - t) ** 3
          const at = (a: number, b: number) => a + (b - a) * eased
          setView({
            x: at(from.x, target.x),
            y: at(from.y, target.y),
            scale: 1 / at(1 / from.scale, 1 / target.scale),
          })
          if (t < 1) frame = win.requestAnimationFrame(step)
        }
        frame = win.requestAnimationFrame(step)
      }

      /**
       * Magnifies by a factor around a point of the map, which stays where it
       * is on the screen. Without a point, around the middle of the view.
       * Returns whether that changed anything: it stops at the ends of the zoom.
       */
      const zoomBy = (factor: number, anchor: Point | null, animate = false): boolean => {
        const l = layout()
        const view = current()
        if (!l || !view || !(l.k > 0)) return false
        const next = Math.min(l.max, Math.max(1, view.scale * factor))
        if (next === view.scale) return false
        const unit = l.k * view.scale
        const [ax, ay] = anchor ?? [view.x + l.width / unit / 2, view.y + l.height / unit / 2]
        const target = {
          x: ax - ((ax - view.x) * view.scale) / next,
          y: ay - ((ay - view.y) * view.scale) / next,
          scale: next,
        }
        if (animate) animateTo(target)
        else {
          stop()
          setView(target)
        }
        return true
      }
      /** Moves the map from one point of the screen to another. */
      const pan = (from: Point, to: Point) => {
        const view = current()
        const l = layout()
        if (!view || !l) return
        const unit = l.k * view.scale
        const [x0, y0] = toChart(...from)
        const [x1, y1] = toChart(...to)
        setView({ x: view.x - (x1 - x0) / unit, y: view.y - (y1 - y0) / unit, scale: view.scale })
      }

      /** Selects the region of a hit, or takes it out when it is selected. */
      const select = (hit: MapHit | null) => {
        const o = options()
        const code = hit?.region
        if (!isMap() || !o.select || !code) return
        const selected = [...(o.selected ?? [])]
        const rest = selected.filter((other) => other !== code)
        const next =
          rest.length < selected.length
            ? rest
            : o.select === 'multiple'
              ? [...selected, code]
              : [code]
        chart.update({ selected: next } as never)
        o.onSelect?.(next, code)
        chart.emit('select', { selected: next, code })
      }

      /** How much the map was magnified when a second finger went down. */
      let pinched = 1
      /** One pointer drags the map, two pinch it and drag it, in pixels of the screen. */
      const drags = gestures(chart, {
        at: (event) => (layout() ? [event.clientX, event.clientY] : undefined),
        distance: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
        press(_, event, first) {
          if (!zoomOn() || !onMap(event)) return false
          stop()
          if (!first) pinched = current()?.scale ?? 1
          return true
        },
        drag: (now, previous) => pan(previous, now),
        pinch(factor, middle, previous) {
          zoomBy((pinched * factor) / (current()?.scale ?? 1), toMapPoint(...previous))
          pan(previous, middle)
        },
        end(dragged) {
          // The cursor of a drag goes with the next render.
          if (dragged) chart.update({})
        },
      })
      const onWheel = (event: WheelEvent) => {
        const { zoom } = options()
        if (!zoomOn() || (typeof zoom === 'object' && zoom.wheel === false) || !onMap(event)) return
        const changed = zoomBy(
          Math.exp(-event.deltaY * (event.ctrlKey ? WHEEL_SPEED_PINCH : WHEEL_SPEED)),
          toMapPoint(event.clientX, event.clientY),
        )
        // The page must not scroll while the wheel zooms the map, and scrolls on
        // at the ends of the zoom. (A pinch there would zoom the page instead.)
        if (changed || event.ctrlKey) event.preventDefault()
      }
      const onDoubleClick = (event: MouseEvent) => {
        if (zoomOn() && onMap(event))
          zoomBy(ZOOM_STEP, toMapPoint(event.clientX, event.clientY), true)
      }
      /** Moves the map to what the keyboard walked to, when that is out of sight. */
      const reveal = () => {
        if (!zoomOn() || chart.highlightSource !== 'index' || !chart.active) return
        const to = (chart.interaction as Partial<MapInteraction>).reveal?.(chart.active.index)
        if (to) animateTo(to)
      }
      const onKey = ({ key, target }: KeyboardEvent): boolean => {
        if (target !== svg() || !isMap()) return false
        // (Once the keyboard plugin has taken the key too.)
        if (/^(Arrow|Home$|End$)/.test(key)) schedule(reveal, reveal)
        if (zoomOn() && (key === '+' || key === '=')) zoomBy(ZOOM_STEP, null, true)
        else if (zoomOn() && key === '-') zoomBy(1 / ZOOM_STEP, null, true)
        else if (zoomOn() && key === '0') animateTo({ x: 0, y: 0, scale: 1 })
        else if (options().select && (key === 'Enter' || key === ' ') && chart.active)
          select(chart.active)
        else return false
        return true
      }
      const onControl = (event: MouseEvent) => {
        const button = (event.target as Element).closest('button')
        if (button) zoomBy(button.value === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP, null, true)
      }

      // (Not passive: the wheel must be kept from scrolling the page.)
      host.addEventListener('wheel', onWheel, { passive: false })
      host.addEventListener('dblclick', onDoubleClick)
      const offKeys = onKeys(host, onKey)
      const off = chart.on('click', ({ hit }) => select(hit))

      const removeControls = () => {
        if (!controls) return
        controls.remove()
        controls = undefined
        release?.()
      }
      /** The zoom buttons, laid over a corner of the map. */
      const renderControls = () => {
        if (!zoomOn()) {
          removeControls()
          return
        }
        if (!controls) {
          controls = doc.createElement('div')
          controls.className = 'tc-map-zoom'
          for (const [i, d] of ICONS.entries()) {
            const button = doc.createElement('button')
            button.type = 'button'
            button.className = 'tc-download-toggle'
            button.value = i ? 'out' : 'in'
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
        const { zoom } = options()
        const labels = typeof zoom === 'object' ? zoom.labels : undefined
        const view = current()
        const max = layout()?.max ?? 1
        const [zoomIn, zoomOut] = controls.querySelectorAll('button')
        if (zoomIn && zoomOut && view) {
          zoomIn.setAttribute('aria-label', labels?.in ?? 'Zoom in')
          zoomOut.setAttribute('aria-label', labels?.out ?? 'Zoom out')
          zoomIn.disabled = view.scale >= max
          zoomOut.disabled = view.scale <= 1
        }
      }

      return {
        // The stylesheet takes drags and pinches for a map that can be
        // magnified, so the page does not scroll or zoom under the finger.
        svgAttrs: () => (zoomOn() ? { 'data-zoom': drags.active() ? 'drag' : '' } : undefined),
        afterRender: renderControls,
        destroy() {
          stop()
          cancel(reveal)
          off()
          drags.destroy()
          host.removeEventListener('wheel', onWheel)
          host.removeEventListener('dblclick', onDoubleClick)
          offKeys()
          removeControls()
        },
      }
    },
  }
  return self
}
