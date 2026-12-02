import { area, Chart } from '@tabler/charts'
// Enables `zoom` and `view`.
import '@tabler/charts/zoom'
import type { Demo } from '../demo.ts'

const DAYS = 120
const DAY = 86_400_000
const start = Date.UTC(2026, 5, 3)
const labels = Array.from({ length: DAYS }, (_, i) => start + i * DAY)
/** A week that repeats on a slow wave, the same on every load. */
const wave = (i: number, base: number, swing: number) =>
  Math.round(base + swing * Math.sin(i / 9) + (swing / 2) * Math.sin(i * 0.9) + i * (base / 400))

export const zoomDemo: Demo = {
  id: 'zoom',
  title: 'Zoom',
  description:
    'zoom: true lets the reader zoom along the categories of line, area, bar and candlestick charts: the wheel or a pinch magnifies around the pointer, a drag over the plot picks a range, Shift with a drag or the wheel moves it, a double click shows everything again. The buttons and the +, - and 0 keys do the same (Shift with an arrow moves the range). The range shown is the view option, as indexes of the first and last category, so it can be set and read; the value axis follows the values in it.',
  mount(el, controls) {
    const last = { start: DAYS - 30, end: DAYS - 1 }
    const chart = new Chart(el, {
      type: area,
      data: {
        labels,
        series: [
          { name: 'Visitors', values: labels.map((_, i) => wave(i, 1800, 420)) },
          { name: 'Sign-ups', values: labels.map((_, i) => wave(i + 14, 700, 160)) },
        ],
      },
      x: { type: 'time', utc: true },
      y: { format: { notation: 'compact' } },
      locale: 'en-US',
      aspectRatio: 2.8,
      title: 'Traffic',
      zoom: true,
      view: last,
    })

    const range = controls.output('view')
    const show = () => {
      const { view } = chart.config
      range(view ? `${view.start ?? 0} – ${view.end ?? DAYS - 1}` : 'everything')
    }
    chart.on('render', show)
    show()
    controls.button('Last 30 days', () => chart.update({ view: last }))
    controls.button('Everything', () => chart.update({ view: undefined }))
    controls.select('Wheel', ['on', 'off'] as const, 'on', (value) =>
      chart.update({ zoom: { wheel: value === 'on' } }),
    )
  },
}
