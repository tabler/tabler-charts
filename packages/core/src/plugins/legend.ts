import type { ResolvedLegend } from '../chart.ts'
import { swatchShape } from '../features.ts'
import { legendContent } from '../legend.ts'
import type { ChartPlugin } from '../plugin.ts'
import { render } from '../render/dom.ts'
import { legendBeside } from './container.ts'

/** The side a legend beside the chart takes in a right-to-left chart. */
const MIRROR: Record<string, string | undefined> = { left: 'right', right: 'left' }

/** Whether a legend at `position` stands beside the chart. */
export const besideChart = (position: string | undefined): boolean =>
  position === 'left' || position === 'right'

/**
 * The side of the chart a legend takes: the `position` asked for, with left and
 * right swapped in a right-to-left chart. `'auto'` is beside the chart when
 * `fits` says the legend leaves it enough room there, and below it otherwise.
 */
export function legendSide(
  position: ResolvedLegend['position'],
  rtl: boolean,
  fits: (position: string) => boolean,
): string {
  const auto = position === 'auto' || position === 'auto-left'
  const asked = auto ? (position === 'auto' ? 'right' : 'left') : position
  const at = (rtl && MIRROR[asked]) || asked
  return auto && !fits(at) ? 'bottom' : at
}

/** Whether a legend at `position` comes after the chart, on a page that reads right to left or not. */
export const followsChart = (position: string | undefined, rtl: boolean): boolean =>
  position === 'bottom' || (besideChart(position) && (position === 'right') !== rtl)

/**
 * An HTML legend (`.tc-legend`) with toggle buttons, above, below or beside the SVG.
 * Shown for two or more entries unless the `legend` option says otherwise.
 */
export function legend(): ChartPlugin {
  return {
    name: 'legend',
    install(chart) {
      const host = chart.element
      // Take over a server-rendered legend instead of adding a second one.
      let el = host.querySelector<HTMLElement>(':scope > .tc-legend') ?? undefined
      let adopt = el?.firstElementChild ?? null
      let bound = false
      const onClick = (event: Event) => {
        const button = (event.target as Element).closest?.('.tc-legend-item')
        const key = button?.getAttribute('data-key')
        // The re-render updates the focus: a series just hidden gives it up.
        if (key != null) chart.toggleSeries(key)
      }

      /**
       * The legend entry in focus: pointed at with a mouse or reached with the
       * keyboard. Its marks stay as they are and the others fade (`[data-focus]`
       * on the svg, `.tc-series-focus` on its marks), so one series can be read
       * among many. A mark names its entry by key (`data-entry`, empty when
       * several share it); without one, it is of the entry in its color slot.
       * Touch has no hover: a tap only toggles.
       */
      let focus: Element | null = null
      const applyFocus = () => {
        const svg = host.querySelector(':scope > svg.tc-chart')
        if (!svg) return
        const slot = focus?.isConnected
          ? Array.from(focus.classList).find((name) => /^tc-series-\d+$/.test(name))
          : undefined
        const on = !!slot && !focus?.classList.contains('tc-legend-item-hidden')
        svg.toggleAttribute('data-focus', on)
        const key = focus?.getAttribute('data-key')
        for (const mark of svg.querySelectorAll('.tc-series,[data-entry]')) {
          const entry = mark.getAttribute('data-entry')
          const its =
            entry === null ? mark.classList.contains(slot as string) : !entry || entry === key
          mark.classList.toggle('tc-series-focus', on && its)
        }
      }
      const setFocus = (next: Element | null) => {
        focus = next
        applyFocus()
      }
      const item = (event: Event) => (event.target as Element).closest?.('.tc-legend-item') ?? null
      const onPointerOver = (event: PointerEvent) => {
        if (event.pointerType !== 'touch') setFocus(item(event))
      }
      const onPointerLeave = () => setFocus(el?.querySelector(':focus') ? focus : null)
      const onFocusIn = (event: FocusEvent) => {
        const button = item(event)
        if (button?.matches(':focus-visible')) setFocus(button)
      }
      const onFocusOut = (event: FocusEvent) => {
        if (!el?.contains(event.relatedTarget as Node | null)) setFocus(null)
      }
      const listeners = [
        ['click', onClick],
        ['pointerover', onPointerOver],
        ['pointerleave', onPointerLeave],
        ['focusin', onFocusIn],
        ['focusout', onFocusOut],
      ] as const
      const listen = (on: boolean) => {
        for (const [type, handler] of listeners) {
          if (on) el?.addEventListener(type, handler as EventListener)
          else el?.removeEventListener(type, handler as EventListener)
        }
      }

      const remove = () => {
        if (!el) return
        render(el, null)
        listen(false)
        bound = false
        setFocus(null)
        el.remove()
        el = undefined
        legendBeside(host, null)
      }

      /** Whether the legend follows the SVG in the container (below it, or beside it at the end). */
      let after = false
      const side = () => besideChart(el?.dataset.position)

      /** Keep the legend right before or after the SVG, whatever else lives in the container. */
      const place = () => {
        if (!el) return
        const svg = host.querySelector(':scope > svg.tc-chart')
        if (after) {
          if (!svg) {
            if (!el.isConnected) host.appendChild(el)
          } else if (svg.nextElementSibling !== el) {
            svg.after(el)
          }
        } else if (!el.isConnected || el.nextElementSibling !== svg) {
          host.insertBefore(el, svg ?? host.firstChild)
        }
      }

      /** Put the legend at `position`: beside the chart it comes first on the container's start side. */
      const put = (position: string) => {
        if (!el) return
        el.dataset.position = position
        after = followsChart(position, side() && getComputedStyle(host).direction === 'rtl')
        place()
        // The container lays a legend beside the chart out in two columns (style.css).
        legendBeside(host, side() ? (after ? 'end' : 'start') : null)
      }

      /** Space between the chart and a legend beside it. */
      const gap = () => Number.parseFloat(getComputedStyle(host).columnGap) || 0

      /**
       * Whether a legend beside the chart leaves it two thirds of the container.
       * Measured where the legend stands: moved, it would lose the keyboard focus.
       */
      const fitsBeside = (position: string) => {
        if (!el) return false
        el.dataset.position = position
        place()
        legendBeside(host, after ? 'end' : 'start')
        return (el.offsetWidth + gap()) * 3 <= host.clientWidth
      }

      return {
        beforeRender({ config, legend, hidden }) {
          if (!legend.show || typeof document === 'undefined') {
            remove()
            return
          }
          if (!el) {
            el = host.ownerDocument.createElement('div')
            el.className = 'tc-legend'
          }
          if (!bound) {
            listen(true)
            bound = true
          }
          // A right-to-left chart reads right to left, whatever the page around it.
          el.dir = chart.rtl ? 'rtl' : ''
          render(el, legendContent(legend.items, hidden, swatchShape(config)), adopt)
          adopt = null
          put(legendSide(legend.position, chart.rtl, fitsBeside))
        },
        // With its margin: the gap to the chart is taken from the container too.
        reservedHeight() {
          if (!el?.isConnected || side()) return 0
          const { marginTop, marginBottom } = getComputedStyle(el)
          return (
            el.offsetHeight +
            (Number.parseFloat(marginTop) || 0) +
            (Number.parseFloat(marginBottom) || 0)
          )
        },
        reservedWidth() {
          return el?.isConnected && side() ? el.offsetWidth + gap() : 0
        },
        afterRender() {
          place()
          // A re-render may bring new marks (or new classes): fade them too.
          if (focus) applyFocus()
        },
        destroy: remove,
      }
    },
  }
}
