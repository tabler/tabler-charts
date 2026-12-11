import { area } from '@tabler/charts'
import { C, definePage } from '../page.ts'

// A forecast: past September the line is dashed and the area under it lighter.
export default definePage({
  title: 'Recurring revenue, with forecast',
  subtitle: 'Monthly recurring revenue, thousands of dollars; October–December forecast',
  source: 'Illustrative data',
  config: {
    type: area,
    data: {
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      series: [
        {
          name: 'Revenue',
          values: [42, 45, 44, 49, 53, 52, 58, 61, 64, 68, 72, 77],
          color: C.blue,
          dashFrom: 'Sep',
        },
      ],
    },
    curve: 'monotone',
    points: 'last',
    legend: false,
    y: { format: (v: number) => `$${v}k` },
    aspectRatio: 2,
  },
})
