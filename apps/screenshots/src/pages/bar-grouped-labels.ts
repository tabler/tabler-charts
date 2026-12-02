import { bar } from '@tabler/charts'
import { definePage } from '../page.ts'

export default definePage({
  title: 'Revenue and costs',
  subtitle: 'By quarter: the value at the end of every bar, below it when negative',
  config: {
    type: bar,
    data: {
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [
        { name: 'Revenue', values: [42_000, 51_500, 47_200, 63_800] },
        { name: 'Costs', values: [31_000, 35_400, -4_200, 44_100] },
      ],
    },
    valueLabels: true,
    y: { format: { style: 'currency', currency: 'USD', notation: 'compact' } },
    aspectRatio: 2,
  },
})
