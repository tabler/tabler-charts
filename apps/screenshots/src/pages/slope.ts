import { slope } from '@tabler/charts'
import { definePage } from '../page.ts'

export default definePage({
  title: 'Latency after the move',
  subtitle: 'Median response time by region, milliseconds',
  width: 640,
  config: {
    type: slope,
    data: {
      labels: ['Before', 'After'],
      series: [
        { name: 'Virginia', values: [82, 64] },
        { name: 'Frankfurt', values: [96, 91] },
        { name: 'London', values: [92, 88] },
        { name: 'Singapore', values: [148, 119] },
        { name: 'São Paulo', values: [131, 172] },
      ],
    },
    change: true,
    aspectRatio: 1.6,
  },
  hover: { x: 0.5, y: 0.35 },
})
