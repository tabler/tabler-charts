import { bar, donut } from '@tabler/charts'
import { change, dashboard, last, num } from '../dashboard.ts'
import { C, MONTHS } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up subscription business: what each month added to the recurring
// revenue and what it lost, and the plans that revenue comes from.
const random = seeded(5)
const START = 182_000
const added = MONTHS.map((_, m) => Math.round(9200 + m * 620 + random() * 3600))
const expansion = MONTHS.map((_, m) => Math.round(3100 + m * 330 + random() * 1700))
const churned = MONTHS.map((_, m) => -Math.round(4300 + (m === 7 ? 4600 : 0) + random() * 1500))
const net = MONTHS.map(
  (_, m) => (added[m] as number) + (expansion[m] as number) + (churned[m] as number),
)
const mrr: number[] = []
for (const value of net) mrr.push((mrr.at(-1) ?? START) + value)
const churn = churned.map((value, m) => (-value / (mrr[m - 1] ?? START)) * 100)
const customers = mrr.map((value, m) => Math.round(value / (61 + m * 0.55)))
const account = mrr.map((value, m) => value / (customers[m] as number))

const usd = { style: 'currency', currency: 'USD', notation: 'compact' } as const
const total = last(mrr)

export default dashboard({
  title: 'Subscription revenue',
  subtitle: 'January to December 2025',
  tiles: [
    {
      name: 'Monthly recurring revenue',
      value: `$${num(total)}`,
      note: `${change(START, total)} this year`,
      trend: 'up',
      data: mrr,
      variant: 'area',
      color: C.blue,
    },
    {
      name: 'Customers',
      value: num(last(customers)),
      note: `${change(customers[0] as number, last(customers))} since January`,
      trend: 'up',
      data: customers,
      color: C.teal,
    },
    {
      name: 'Revenue churn',
      value: `${num(last(churn), 1)}%`,
      note: `peak ${num(Math.max(...churn), 1)}% in August`,
      data: churn,
      variant: 'bar',
      color: C.coral,
    },
    {
      name: 'Revenue per customer',
      value: `$${num(last(account), 2)}`,
      note: `${change(account[0] as number, last(account))} since January`,
      trend: 'up',
      data: account,
      color: C.violet,
    },
  ],
  main: {
    title: 'Recurring revenue, gained and lost',
    config: {
      type: bar,
      data: {
        labels: MONTHS,
        series: [
          { name: 'New', values: added, color: C.blue },
          { name: 'Expansion', values: expansion, color: C.teal },
          { name: 'Churned', values: churned, color: C.coral },
          { name: 'Net', values: net, type: 'line', color: C.ink },
        ],
      },
      stacked: true,
      y: { format: usd },
      radius: 3,
    },
  },
  side: {
    title: 'Revenue by plan',
    config: {
      type: donut,
      data: [
        { name: 'Business', value: Math.round(total * 0.46), color: C.blue },
        { name: 'Team', value: Math.round(total * 0.35), color: C.teal },
        { name: 'Starter', value: Math.round(total * 0.19), color: C.amber },
      ],
      format: { ...usd, maximumFractionDigits: 0 },
      center: { label: 'per month' },
      gap: 3,
      cornerRadius: 6,
    },
  },
  hover: { x: 0.69, y: 0.36 },
})
