import { bar, Chart, line } from '@tabler/charts'
import '@tabler/charts/style.css'

new Chart('#bars', {
  type: bar,
  data: {
    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
    series: [{ name: 'Revenue', values: [42_000, 51_500, 47_200, 63_800] }],
  },
  y: { format: { style: 'currency', currency: 'USD', notation: 'compact' } },
  valueLabels: true, // in the axis format: $42K
  locale: 'en-US',
})

new Chart('#line', {
  type: line,
  data: {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    series: [{ name: 'Active users', values: [820, 932, 901, 934, 1290] }],
  },
  valueLabels: { points: 'all' }, // the last point by default
  locale: 'en-US',
})

// A line over bars: only the line is labelled, at every point. `overMarks`
// keeps the labels that have no free place and would lie over a bar.
new Chart('#sales', {
  type: bar,
  data: {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    series: [
      { name: 'Sold', values: [120, 180, 90, 210, 160], valueLabels: false },
      { name: 'Price', values: [140, 95, 130, 100, 150], type: 'line' },
    ],
  },
  valueLabels: { points: 'all', overMarks: true },
  locale: 'en-US',
})
