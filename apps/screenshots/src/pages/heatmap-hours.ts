import { heatmap } from '@tabler/charts'
import { definePage } from '../page.ts'

// A made-up salon: visits booked in each hour of the week.
export default definePage({
  title: 'Busiest hours at the salon',
  subtitle: 'Visits booked per hour, an average week',
  width: 720,
  config: {
    type: heatmap,
    data: {
      labels: ['8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19'],
      series: [
        { name: 'Mon', values: [1, 2, 3, 3, 4, 3, 2, 3, 5, 6, 5, 2] },
        { name: 'Tue', values: [1, 3, 4, 4, 5, 4, 3, 4, 6, 7, 6, 3] },
        { name: 'Wed', values: [2, 3, 5, 5, 5, 4, 4, 5, 7, 8, 6, 3] },
        { name: 'Thu', values: [2, 4, 5, 6, 6, 5, 5, 7, 9, 10, 8, 4] },
        { name: 'Fri', values: [3, 5, 7, 8, 8, 7, 8, 9, 12, 12, 11, 6] },
        { name: 'Sat', values: [5, 8, 10, 11, 12, 10, 9, 8, 6, 4, 2, 0] },
      ],
    },
    levels: 6,
    scale: { low: 'Less', high: 'More' },
    x: { position: 'top' },
    outlines: [
      { series: 'Fri', x: ['16', '18'] },
      { series: 'Sat', x: ['10', '12'] },
    ],
    gap: 3,
    radius: 4,
    aspectRatio: 2.2,
  },
})
