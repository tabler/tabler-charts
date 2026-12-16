import { area, gauge } from '@tabler/charts'
import { dashboard, daysFrom, last, mean, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up company's use of language models in a month: tokens by model
// size, and how much of its budget each team has spent.
const random = seeded(71)
const DAYS = daysFrom(Date.UTC(2026, 10, 1), 30)
// November 1 is a Sunday.
const tokens = (base: number, growth: number) =>
  DAYS.map((_, day) => {
    const weekend = day % 7 === 0 || day % 7 === 6 ? 0.5 : 1
    return (
      Math.round(base * weekend * (1 + (growth * day) / 29) * (0.92 + random() * 0.16) * 10) / 10
    )
  })
const large = tokens(14, 0.25)
const medium = tokens(22, 0.6)
const small = tokens(17, 1.5)
const daily = DAYS.map(
  (_, day) => (large[day] as number) + (medium[day] as number) + (small[day] as number),
)
// Dollars per million tokens, by model size.
const cost = DAYS.map(
  (_, day) =>
    (large[day] as number) * 9 + (medium[day] as number) * 3 + (small[day] as number) * 0.6,
)
const requests = daily.map((value) => Math.round(value * 410 * (0.95 + random() * 0.1)))
const response = DAYS.map((_, day) => 2.3 - day * 0.024 + random() * 0.25)
const cached = DAYS.map((_, day) => 38 + day * 0.8 + random() * 5)

export default dashboard({
  title: 'AI usage',
  subtitle: 'November 2026, all teams',
  tiles: [
    {
      name: 'Spend',
      value: `$${num(sum(cost))}`,
      note: `$${num(sum(cost) / sum(daily), 2)} per million tokens`,
      data: cost,
      variant: 'area',
      color: C.violet,
    },
    {
      name: 'Requests',
      value: num(sum(requests)),
      note: `${num(mean(requests))} a day`,
      data: requests,
      variant: 'bar',
      color: C.blue,
    },
    {
      name: 'Response time',
      value: `${num(mean(response), 1)} s`,
      note: `down to ${num(last(response), 1)} s`,
      trend: 'up',
      data: response,
      color: C.teal,
    },
    {
      name: 'Served from cache',
      value: `${num(mean(cached))}%`,
      note: `up to ${num(last(cached))}%`,
      trend: 'up',
      data: cached,
      color: C.amber,
    },
  ],
  main: {
    title: 'Tokens by model',
    config: {
      type: area,
      data: {
        labels: DAYS,
        series: [
          { name: 'Large', values: large, color: C.violet },
          { name: 'Medium', values: medium, color: C.blue },
          { name: 'Small', values: small, color: C.teal },
        ],
      },
      stacked: true,
      x: { type: 'time', utc: true },
      y: { format: (value: number) => `${value}M` },
    },
  },
  side: {
    title: 'Budget spent by team',
    config: {
      type: gauge,
      data: [
        { name: 'Product', value: 84, color: C.violet },
        { name: 'Support', value: 67, color: C.blue },
        { name: 'Research', value: 46, color: C.teal },
      ],
      thickness: 12,
      gap: 5,
      cornerRadius: 6,
      center: { value: '84%', label: 'product' },
    },
  },
  hover: { x: 0.62, y: 0.35 },
})
