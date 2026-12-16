import { area, Chart } from '@tabler/charts'
import '@tabler/charts/style.css'

new Chart('#chart', {
  type: area,
  data: {
    labels: ['2026-10-23', '2026-10-28', '2026-11-05', '2026-11-10', '2026-11-17', '2026-11-25'],
    series: [{ name: 'Visibility', values: [0.152, 0.152, 0.165, 0.17, 0.18, 0.184] }],
  },
  x: { type: 'time' },
  y: { format: { style: 'percent', maximumFractionDigits: 1 }, min: 0.14 },
  fill: 'gradient',
  annotations: [
    // An event on the series: a line down to the axis, a ring and a pill with a status dot.
    { x: '2026-10-28', y: 0.152, label: 'FAQ page', stem: true, badge: true, color: 'green' },
    { x: '2026-11-10', y: 0.17, label: 'Pricing table', stem: true, badge: true, color: 'green' },
  ],
  valueLabels: { badge: true }, // the current value in a pill of the series color
  locale: 'en-US',
})

// Stems and rings in the series color, status dots green:
// .tc-annotation-marker { --tc-annotation-line-color: var(--tc-color-1); }
