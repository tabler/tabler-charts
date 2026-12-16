import { area, donut } from '@tabler/charts'
import { dashboard, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// One sunny day of a made-up house with panels on the roof, every half hour:
// what the sun gives, what the house uses, and the rest from or to the grid.
const random = seeded(23)
const TIMES = Array.from({ length: 48 }, (_, i) => Date.UTC(2026, 5, 18, 0, i * 30))
const round = (value: number) => Math.round(value * 100) / 100
const solar = TIMES.map((_, i) => {
  const hour = i / 2
  if (hour < 4.5 || hour > 21) return 0
  const sun = Math.sin(((hour - 4.5) / 16.5) * Math.PI) ** 1.7
  const cloud = hour >= 14 && hour <= 15 ? 0.62 : 1
  return round(6.2 * sun * cloud * (0.96 + random() * 0.08))
})
const used = TIMES.map((_, i) => {
  const hour = i / 2
  const peak = (at: number, size: number, width: number) =>
    size * Math.exp(-((hour - at) ** 2) / width)
  return round(
    0.38 + peak(7.5, 1.5, 1.6) + peak(13, 0.9, 3) + peak(19.5, 2.9, 3.4) + random() * 0.2,
  )
})
const sold = solar.map((value, i) => round(Math.max(0, value - (used[i] as number))))
const bought = solar.map((value, i) => round(Math.max(0, (used[i] as number) - value)))
// Half-hour values in kilowatts, so half of their sum is kilowatt-hours.
const kwh = (values: readonly number[]) => sum(values) / 2
const own = kwh(solar) - kwh(sold)

export default dashboard({
  title: 'Home energy',
  subtitle: 'Thursday, 18 June 2026',
  tiles: [
    {
      name: 'Produced',
      value: `${num(kwh(solar), 1)} kWh`,
      note: `peak ${num(Math.max(...solar), 1)} kW`,
      data: solar,
      variant: 'area',
      color: C.amber,
    },
    {
      name: 'Used at home',
      value: `${num(kwh(used), 1)} kWh`,
      note: `${num((own / kwh(used)) * 100)}% from the roof`,
      data: used,
      color: C.blue,
    },
    {
      name: 'Sold to the grid',
      value: `${num(kwh(sold), 1)} kWh`,
      note: `earned €${num(kwh(sold) * 0.08, 2)}`,
      data: sold,
      variant: 'area',
      color: C.teal,
    },
    {
      name: 'Bought from the grid',
      value: `${num(kwh(bought), 1)} kWh`,
      note: `cost €${num(kwh(bought) * 0.31, 2)}`,
      data: bought,
      variant: 'bar',
      color: C.coral,
    },
  ],
  main: {
    title: 'Power through the day',
    config: {
      type: area,
      data: {
        labels: TIMES,
        series: [
          { name: 'Solar', values: solar, color: C.amber },
          { name: 'Home use', values: used, color: C.blue },
        ],
      },
      x: { type: 'time', utc: true },
      y: { format: (value: number) => `${value} kW` },
      annotations: [{ x: Date.UTC(2026, 5, 18, 21), label: 'Sunset', color: C.slate }],
    },
  },
  side: {
    title: 'Where the solar power went',
    config: {
      type: donut,
      data: [
        { name: 'Sold', value: round(kwh(sold)), color: C.teal },
        { name: 'Used directly', value: round(own), color: C.blue },
      ],
      format: (value: number) => `${num(value, 1)} kWh`,
      center: { value: num(kwh(solar), 1), label: 'kWh produced' },
      gap: 3,
      cornerRadius: 6,
    },
  },
  hover: { x: 0.42, y: 0.12 },
})
