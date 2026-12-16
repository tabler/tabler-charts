import { bar, funnel } from '@tabler/charts'
import { dashboard, daysFrom, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up autumn campaign: thirty days of ads, the way from a click to a
// paying customer, and what a customer costs in each channel.
const random = seeded(37)
const DAYS = daysFrom(Date.UTC(2026, 9, 1), 30)
const clicks = DAYS.map((_, day) => Math.round(1150 + day * 26 + random() * 420))
const spend = clicks.map((count) => Math.round(count * (0.5 + random() * 0.09)))
const signups = clicks.map((count) => Math.round(count * (0.09 + random() * 0.03)))
const paid = signups.map((count) => Math.round(count * (0.22 + random() * 0.08)))
const revenue = paid.map((count) => count * 96)
const cost = spend.map((value, day) => value / (paid[day] as number))

const usd = (value: number) => `$${num(value)}`

export default dashboard({
  title: 'Autumn campaign',
  subtitle: '1 to 30 October 2026, all channels',
  tiles: [
    {
      name: 'Ad spend',
      value: usd(sum(spend)),
      note: `${num((sum(spend) / 32_000) * 100)}% of the $32,000 budget`,
      data: spend,
      variant: 'bar',
      color: C.slate,
    },
    {
      name: 'Revenue',
      value: usd(sum(revenue)),
      note: `${num(sum(revenue) / sum(spend), 1)}× the ad spend`,
      trend: 'up',
      data: revenue,
      variant: 'area',
      color: C.teal,
    },
    {
      name: 'Sign-ups',
      value: num(sum(signups)),
      note: `${num((sum(signups) / sum(clicks)) * 100, 1)}% of clicks`,
      data: signups,
      color: C.blue,
    },
    {
      name: 'Cost per customer',
      value: `$${num(sum(spend) / sum(paid), 2)}`,
      note: 'target under $25',
      data: cost,
      color: C.amber,
    },
  ],
  main: {
    title: 'From click to customer',
    config: {
      type: funnel,
      aspectRatio: 1.95,
      data: [
        { name: 'Clicks', value: sum(clicks) },
        { name: 'Product page', value: Math.round(sum(clicks) * 0.58) },
        { name: 'Pricing', value: Math.round(sum(clicks) * 0.27) },
        { name: 'Sign-ups', value: sum(signups) },
        { name: 'Customers', value: sum(paid) },
      ],
    },
    style: { '--tc-funnel-color': C.blue },
  },
  side: {
    title: 'Cost per customer by channel',
    config: {
      type: bar,
      orientation: 'horizontal',
      data: {
        labels: ['Email', 'Search', 'Social', 'Video', 'Display'],
        series: [{ name: 'Cost per customer', values: [9, 17, 23, 31, 38], color: C.amber }],
      },
      // Room for the value after the longest bar.
      y: { show: false, grid: false, nice: false, max: 50 },
      valueLabels: { format: usd },
      legend: false,
      maxBarWidth: 18,
      aspectRatio: 0.95,
    },
  },
})
