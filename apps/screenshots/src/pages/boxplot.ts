import { boxplot } from '@tabler/charts'
import { definePage } from '../page.ts'

// A made-up service: how long requests took on each day, in milliseconds.
export default definePage({
  title: 'Response time by weekday',
  subtitle: 'Milliseconds per request, one week',
  config: {
    type: boxplot,
    data: [
      { name: 'Mon', min: 96, q1: 132, median: 158, q3: 190, max: 262, outliers: [348, 410] },
      { name: 'Tue', min: 104, q1: 140, median: 164, q3: 201, max: 280, outliers: [362] },
      { name: 'Wed', min: 90, q1: 126, median: 149, q3: 178, max: 244 },
      { name: 'Thu', min: 110, q1: 151, median: 182, q3: 226, max: 318, outliers: [436, 472] },
      { name: 'Fri', min: 118, q1: 160, median: 196, q3: 240, max: 334, outliers: [455] },
      { name: 'Sat', min: 78, q1: 104, median: 122, q3: 146, max: 198 },
      { name: 'Sun', min: 74, q1: 98, median: 116, q3: 139, max: 188, outliers: [286] },
    ],
    y: { format: (value: number) => `${value} ms` },
    maxBoxWidth: 48,
    aspectRatio: 1.9,
  },
})
