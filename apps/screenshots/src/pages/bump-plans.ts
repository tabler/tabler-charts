import { bump } from '@tabler/charts'
import { definePage } from '../page.ts'

// Made-up plans: one is withdrawn, another one comes in late and takes the lead.
export default definePage({
  title: 'Which plan earns the most',
  subtitle: 'Rank by revenue per quarter, thousands of dollars',
  width: 760,
  config: {
    type: bump,
    format: (value: number) => `$${value}k`,
    data: {
      labels: ["Q1 '25", "Q2 '25", "Q3 '25", "Q4 '25", "Q1 '26", "Q2 '26"],
      series: [
        { name: 'Starter', values: [48, 44, 37, 29, null, null] },
        { name: 'Team', values: [40, 52, 61, 66, 70, 74] },
        { name: 'Business', values: [31, 39, 58, 72, 78, 83] },
        { name: 'Enterprise', values: [null, null, 34, 69, 91, 118] },
      ],
    },
    aspectRatio: 2,
  },
  hover: { x: 0.48, y: 0.3 },
})
