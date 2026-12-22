import { waterfall } from '@tabler/charts'
import { definePage } from '../page.ts'

// A made-up company, in millions of dollars.
const usd = (value: number) => `$${value}M`

export default definePage({
  title: 'From revenue to profit',
  subtitle: 'Fiscal year 2025, millions of dollars',
  width: 760,
  config: {
    type: waterfall,
    data: [
      { name: 'Revenue', value: 420, total: true },
      { name: 'Cost of goods', value: -160 },
      { name: 'Operations', value: -90 },
      { name: 'R&D', value: -60 },
      { name: 'Grants', value: 24 },
      { name: 'Taxes', value: -30 },
      { name: 'Net profit', total: true },
    ],
    y: { format: usd },
    radius: 3,
    maxBarWidth: 56,
    aspectRatio: 2,
  },
})
