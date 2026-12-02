import { area, Chart, line } from '@tabler/charts'
import '@tabler/charts/zoom' // enables brush, selection, zoom and view
import '@tabler/charts/style.css'

const days = Array.from({ length: 120 }, (_, i) => Date.UTC(2026, 5, 3 + i))
const data = {
  labels: days,
  series: [{ name: 'Visitors', values: days.map((_, i) => 1800 + i * 5) }],
}

// The chart that shows the range. `zoom: true` is optional: zooming it moves the brush.
new Chart('#traffic', { type: line, data, x: { type: 'time' }, sync: 'traffic', zoom: true })

// The brush: all the data, with a range to drag. Same `sync` group.
const brush = new Chart('#traffic-range', {
  type: area,
  data,
  x: { type: 'time' },
  y: { show: false },
  height: 96,
  tooltip: false,
  sync: 'traffic',
  brush: true,
  // The range marked: indexes of the first and last category. Here the last 30 days.
  selection: { start: 90, end: 119 },
})

// The range after a drag (undefined when everything is marked).
brush.on('render', () => console.log(brush.config.selection))
