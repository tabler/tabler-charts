import { area } from '@tabler/charts'
import { C, definePage, MONTHS } from '../page.ts'

export default definePage({
  title: 'Net cash flow',
  subtitle: 'Thousands of dollars a month, below zero in red',
  width: 720,
  config: {
    type: area,
    data: {
      labels: MONTHS,
      series: [
        {
          name: 'Net cash flow',
          values: [42, 28, 9, -14, -31, -18, 6, 24, 37, 19, -8, 33],
          color: C.teal,
          threshold: 0,
        },
      ],
    },
    curve: 'monotone',
    points: 'all',
    legend: false,
    y: { format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } },
    aspectRatio: 2.2,
  },
})
