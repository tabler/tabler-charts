import { area, Chart } from '@tabler/charts'
// Enables `brush`, `selection`, `zoom` and `view`.
import '@tabler/charts/zoom'
import type { Demo } from '../demo.ts'

const DAYS = 120
const DAY = 86_400_000
const start = Date.UTC(2026, 5, 3)
const labels = Array.from({ length: DAYS }, (_, i) => start + i * DAY)
/** A week that repeats on a slow wave, the same on every load. */
const wave = (i: number) =>
  Math.round(1800 + 420 * Math.sin(i / 9) + 210 * Math.sin(i * 0.9) + i * 4.5)
const data = { labels, series: [{ name: 'Visitors', values: labels.map((_, i) => wave(i)) }] }

export const brushDemo: Demo = {
  id: 'brush',
  title: 'Brush',
  description:
    'brush: true turns a chart into an overview with a range marked on it: drag the range to move it, drag one of its ends to resize it, drag elsewhere to draw a new one, double click to mark everything. Charts in the same sync group show the range as their view, and zooming one of them moves the range of the brush. The range is the selection option, as indexes of the first and last category.',
  mount(el, controls) {
    const last = { start: DAYS - 30, end: DAYS - 1 }
    const host = () => {
      const div = document.createElement('div')
      el.append(div)
      return div
    }
    const main = new Chart(host(), {
      type: area,
      data,
      x: { type: 'time', utc: true },
      y: { format: { notation: 'compact' } },
      locale: 'en-US',
      aspectRatio: 2.8,
      title: 'Traffic',
      legend: false,
      sync: 'traffic',
      zoom: true,
    })
    const brush = new Chart(host(), {
      type: area,
      data,
      x: { type: 'time', utc: true },
      y: { show: false, grid: false },
      locale: 'en-US',
      height: 96,
      title: 'Range of the traffic chart',
      legend: false,
      tooltip: false,
      sync: 'traffic',
      brush: true,
      selection: last,
    })

    // The brush has no value axis, so its plot would start further left than
    // the plot above: padding makes up the difference on both sides.
    const pad = { left: 0, right: 0 }
    const align = () => {
      const above = main.interaction?.hitIndex(0)?.area
      const below = brush.interaction?.hitIndex(0)?.area
      if (!above || !below) return
      const left = Math.max(0, pad.left + above.x - below.x)
      const right = Math.max(0, pad.right + below.x + below.width - above.x - above.width)
      if (Math.abs(left - pad.left) < 0.5 && Math.abs(right - pad.right) < 0.5) return
      Object.assign(pad, { left, right })
      brush.update({ padding: { ...pad } })
    }
    main.on('render', align)
    brush.on('render', align)
    align()

    const range = controls.output('selection')
    const show = () => {
      const { selection } = brush.config
      range(selection ? `${selection.start ?? 0} – ${selection.end ?? DAYS - 1}` : 'everything')
    }
    brush.on('render', show)
    show()
    controls.button('Last 30 days', () => brush.update({ selection: last }))
    controls.button('Everything', () => brush.update({ selection: undefined }))
  },
}
