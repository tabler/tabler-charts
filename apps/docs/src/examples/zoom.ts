import { Chart, line } from '@tabler/charts'
import '@tabler/charts/zoom' // enables zoom and view
import '@tabler/charts/style.css'

const days = Array.from({ length: 120 }, (_, i) => Date.UTC(2026, 5, 3 + i))

const chart = new Chart('#traffic', {
  type: line,
  data: { labels: days, series: [{ name: 'Visitors', values: days.map((_, i) => 1800 + i * 5) }] },
  x: { type: 'time' },
  // Wheel, pinch, drag over a range, buttons and the +, - and 0 keys.
  zoom: true,
  // The range shown: indexes of the first and last category. Here the last 30 days.
  view: { start: 90, end: 119 },
})

// The range after a zoom (undefined when everything is shown).
chart.on('render', () => console.log(chart.config.view))
