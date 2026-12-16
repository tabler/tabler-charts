import { heatmap, pie } from '@tabler/charts'
import { dashboard, mean, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up help desk: when the tickets of a week come in, and how.
const random = seeded(13)
const WEEKDAYS: [name: string, load: number][] = [
  ['Mon', 1.35],
  ['Tue', 1.1],
  ['Wed', 1],
  ['Thu', 0.95],
  ['Fri', 0.85],
  ['Sat', 0.4],
  ['Sun', 0.32],
]
const HOURS = Array.from({ length: 13 }, (_, i) => i + 7)
const grid = WEEKDAYS.map(([, load]) =>
  HOURS.map((hour) => {
    const day = 0.25 + Math.exp(-((hour - 10) ** 2) / 5) + 0.75 * Math.exp(-((hour - 15) ** 2) / 7)
    return Math.round(24 * load * day * (0.82 + random() * 0.36))
  }),
)
const daily = grid.map(sum)
const total = sum(daily)
const solved = daily.map((count) => Math.round(count * (0.9 + random() * 0.08)))
const reply = daily.map((count) => Math.round(6 + count / 16 + random() * 3))
const rating = daily.map((count) => 4.8 - count / 900 + random() * 0.12)
const busiest = daily.indexOf(Math.max(...daily))

export default dashboard({
  title: 'Customer support',
  subtitle: 'Monday, 16 November to Sunday, 22 November 2026',
  tiles: [
    {
      name: 'New tickets',
      value: num(total),
      note: `${daily[busiest]} on the busiest day`,
      data: daily,
      variant: 'bar',
      color: C.violet,
    },
    {
      name: 'Solved',
      value: num(sum(solved)),
      note: `${num((sum(solved) / total) * 100)}% of new tickets`,
      data: solved,
      variant: 'area',
      color: C.teal,
    },
    {
      name: 'First reply',
      value: `${num(mean(reply))} min`,
      note: 'target under 30 min',
      data: reply,
      color: C.blue,
    },
    {
      name: 'Customer rating',
      value: `${num(mean(rating), 1)} / 5`,
      note: `best day ${num(Math.max(...rating), 1)}`,
      data: rating,
      color: C.amber,
    },
  ],
  main: {
    title: 'When tickets come in',
    config: {
      type: heatmap,
      data: {
        labels: HOURS.map((hour) => `${String(hour).padStart(2, '0')}:00`),
        series: WEEKDAYS.map(([name], row) => ({ name, values: grid[row] as number[] })),
      },
      format: (value: number) => `${value} tickets`,
      gap: 3,
      radius: 4,
      aspectRatio: 1.95,
    },
    style: { '--tc-heat-color': C.violet },
  },
  side: {
    title: 'Tickets by channel',
    config: {
      type: pie,
      data: [
        { name: 'Chat', value: Math.round(total * 0.44), color: C.violet },
        { name: 'Email', value: Math.round(total * 0.35), color: C.blue },
        { name: 'Phone', value: Math.round(total * 0.21), color: C.teal },
      ],
      gap: 3,
      cornerRadius: 4,
    },
  },
  hover: { x: 0.33, y: 0.34 },
})
