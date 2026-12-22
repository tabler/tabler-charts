import { Chart, heatmap } from '@tabler/charts'
import '@tabler/charts/style.css'

// Rows are series, columns are labels: the same data as line and bar charts.
new Chart('#chart', {
  type: heatmap,
  data: {
    labels: ['00', '04', '08', '12', '16', '20'],
    series: [
      { name: 'Mon', values: [0, 1, 6, 9, 7, 2] },
      { name: 'Tue', values: [0, 0, 5, 8, 9, 3] },
    ],
  },
  // Named bands instead of one hue; or colors: [...] for a scale.
  ranges: [
    { to: 1, color: 'var(--tc-grid-color)', name: 'None' },
    { from: 1, to: 5, color: '#a3d9b1', name: 'Some' },
    { from: 5, color: '#2fb344', name: 'Busy' },
  ],
  gap: 2,
  locale: 'en-US',
})

// One hue in steps, with a "Less … More" scale, the hours on top and a line
// around the busiest ones.
new Chart('#hours', {
  type: heatmap,
  data: {
    labels: ['8', '10', '12', '14', '16', '18'],
    series: [
      { name: 'Thu', values: [0, 5, 5, 8, 10, 5] },
      { name: 'Fri', values: [1, 8, 8, 8, 12, 12] },
    ],
  },
  levels: 6,
  scale: { low: 'Less', high: 'More' },
  x: { position: 'top' },
  outlines: [{ series: 'Fri', x: ['16', '18'] }],
  locale: 'en-US',
})
