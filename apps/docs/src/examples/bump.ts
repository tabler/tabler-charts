import { bump, Chart } from '@tabler/charts'
import '@tabler/charts/style.css'

// The values of each series: the chart ranks them at every label.
new Chart('#chart', {
  type: bump,
  data: {
    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
    series: [
      { name: 'Atlas', values: [96, 128, 171, 214] },
      { name: 'Beacon', values: [140, 152, 160, 188] },
      { name: 'Cairn', values: [118, 160, 182, 196] },
    ],
  },
  // endLabels: false, // a legend instead of names at the ends of the lines
  // points: 'last', // a dot only where each line ends
  locale: 'en-US',
})

// The lowest value first; a region with no value (null) has no rank there.
new Chart('#latency', {
  type: bump,
  ascending: true,
  format: (value) => `${value} ms`,
  data: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr'],
    series: [
      { name: 'Frankfurt', values: [42, 45, 39, 36] },
      { name: 'Virginia', values: [38, 41, 44, 47] },
      { name: 'Singapore', values: [null, null, 41, 34] },
    ],
  },
  locale: 'en-US',
})

// One series in focus: gray lines step back.
new Chart('#focus', {
  type: bump,
  data: {
    labels: ['Jan', 'Feb', 'Mar'],
    series: [
      { name: 'Atlas', values: [12, 19, 31], width: 3 },
      { name: 'Beacon', values: [24, 22, 25], color: 'var(--tc-text-muted)' },
      { name: 'Cairn', values: [18, 26, 23], color: 'var(--tc-text-muted)' },
    ],
  },
  locale: 'en-US',
})
