import { bar, donut } from '@tabler/charts'
import { dashboard, daysFrom, mean, num, shortDate, sum } from '../dashboard.ts'
import { C, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up payment provider in one color, graphite: series differ by shade.
const random = seeded(83)
const DAYS = daysFrom(Date.UTC(2026, 8, 1), 28)
const week = [0.96, 1, 1.04, 1.12, 1.2, 0.82, 0.7]
const cards = DAYS.map((_, day) =>
  Math.round(41_000 * (week[day % 7] as number) * (1 + day * 0.006) + random() * 5200),
)
const transfers = DAYS.map((_, day) =>
  Math.round(19_000 * (week[day % 7] as number) * (1 + day * 0.012) + random() * 3600),
)
const volume = cards.map((value, day) => value + (transfers[day] as number))
const count = volume.map((value) => Math.round(value / (46 + random() * 5)))
const accepted = DAYS.map(() => 96.4 + random() * 1.8)
const refunds = volume.map((value) => Math.round(value * (0.011 + random() * 0.009)))
const total = sum(volume)
const usd = { style: 'currency', currency: 'USD', notation: 'compact' } as const

export default dashboard({
  title: 'Payments',
  subtitle: '1 to 28 September 2026',
  tiles: [
    {
      name: 'Volume',
      value: `$${num(total)}`,
      note: `$${num(mean(volume))} a day`,
      data: volume,
      variant: 'area',
      color: C.ink,
    },
    {
      name: 'Transactions',
      value: num(sum(count)),
      note: `$${num(total / sum(count), 2)} on average`,
      data: count,
      variant: 'bar',
      color: tint(C.ink, 55),
    },
    {
      name: 'Accepted',
      value: `${num(mean(accepted), 1)}%`,
      note: `lowest ${num(Math.min(...accepted), 1)}%`,
      data: accepted,
      color: C.ink,
    },
    {
      name: 'Refunds',
      value: `$${num(sum(refunds))}`,
      note: `${num((sum(refunds) / total) * 100, 1)}% of volume`,
      data: refunds,
      variant: 'bar',
      color: tint(C.ink, 55),
    },
  ],
  main: {
    title: 'Volume by day',
    config: {
      type: bar,
      data: {
        labels: DAYS,
        series: [
          { name: 'Cards', values: cards, color: C.ink },
          { name: 'Transfers', values: transfers, color: tint(C.ink, 40) },
        ],
      },
      stacked: true,
      x: { format: shortDate },
      y: { format: usd },
      radius: 2,
    },
  },
  side: {
    title: 'Volume by country',
    config: {
      type: donut,
      data: [
        { name: 'Germany', value: Math.round(total * 0.44), color: C.ink },
        { name: 'Austria', value: Math.round(total * 0.33), color: tint(C.ink, 60) },
        { name: 'Other', value: Math.round(total * 0.23), color: tint(C.ink, 28) },
      ],
      format: usd,
      center: { value: '44%', label: 'Germany' },
      gap: 3,
      cornerRadius: 4,
    },
  },
  hover: { x: 0.45, y: 0.3 },
})
