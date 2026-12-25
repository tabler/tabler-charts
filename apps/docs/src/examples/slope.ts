import { Chart, slope } from '@tabler/charts'
import '@tabler/charts/style.css'

// Two moments, and a line per series between its values there.
new Chart('#chart', {
  type: slope,
  data: {
    labels: ['2019', '2024'],
    series: [
      { name: 'Chrome', values: [58, 65] },
      { name: 'Safari', values: [17, 19] },
      { name: 'Firefox', values: [9, 3] },
      { name: 'Edge', values: [4, 5] },
    ],
  },
  y: { format: (value) => `${value}%` },
  // How much each line changed, after its name.
  change: { format: (value) => `${value} pts` },
  // change: { percent: true }, // or as a share of the first value
  locale: 'en-US',
})

// The lines that matter: the others step back and keep their places.
new Chart('#latency', {
  type: slope,
  data: {
    labels: ['Before', 'After'],
    series: [
      { name: 'Virginia', values: [82, 77] },
      { name: 'Frankfurt', values: [96, 91] },
      { name: 'Singapore', values: [148, 139] },
      { name: 'São Paulo', values: [131, 172] },
    ],
  },
  highlight: ['Virginia', 'São Paulo'],
  y: { format: (value) => `${value} ms` },
  locale: 'en-US',
})

// How far the other lines step back:
// #latency { --tc-slope-muted-opacity: 0.2; }
