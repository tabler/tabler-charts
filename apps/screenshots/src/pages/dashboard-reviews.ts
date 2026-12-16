import { donut, scatter } from '@tabler/charts'
import { dashboard, mean, num, sum } from '../dashboard.ts'
import { C, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up team's pull requests of a quarter: the larger one is, the longer
// it waits. The few over two days stand out in violet, the rest is gray.
const random = seeded(107)
const LIMIT = 48
const points = Array.from({ length: 96 }, () => {
  const lines = Math.round(12 + random() ** 2.1 * 880)
  const wait = 2 + lines * 0.045 + random() ** 2 * 22 + (random() < 0.05 ? 18 : 0)
  return { x: lines, y: Math.round(wait * 10) / 10 }
})
const quick = points.filter((point) => point.y <= LIMIT)
const slow = points.filter((point) => point.y > LIMIT)
// The quarter by week: eight pull requests in each of the twelve.
const weeks = Array.from({ length: 12 }, (_, week) => points.slice(week * 8, week * 8 + 8))
const wait = weeks.map((list) => mean(list.map((point) => point.y)))
const size = weeks.map((list) => mean(list.map((point) => point.x)))
const comments = weeks.map((list) => sum(list.map((point) => Math.round(1 + point.x / 60))))
const within = weeks.map((list) => list.filter((point) => point.y <= 24).length)
const day = points.filter((point) => point.y <= 24).length
const two = quick.length - day

export default dashboard({
  title: 'Code review',
  subtitle: 'Pull requests merged in the third quarter of 2026',
  tiles: [
    {
      name: 'Time to merge',
      value: `${num(mean(points.map((point) => point.y)))} h`,
      note: `best week ${num(Math.min(...wait))} h`,
      data: wait,
      color: C.violet,
    },
    {
      name: 'Merged in a day',
      value: `${num((day / points.length) * 100)}%`,
      note: `${day} of ${points.length} pull requests`,
      data: within,
      variant: 'bar',
      color: C.slate,
    },
    {
      name: 'Lines changed',
      value: num(mean(points.map((point) => point.x))),
      note: 'in an average pull request',
      data: size,
      color: C.slate,
    },
    {
      name: 'Review comments',
      value: num(sum(comments)),
      note: `${num(sum(comments) / points.length, 1)} per pull request`,
      data: comments,
      variant: 'bar',
      color: C.slate,
    },
  ],
  main: {
    title: 'Size against time to merge',
    config: {
      type: scatter,
      data: {
        series: [
          { name: 'Up to two days', points: quick, color: C.slate },
          { name: 'Longer', points: slow, color: C.violet },
        ],
      },
      x: { max: 1000, ticks: 5, format: (value: number) => `${value} lines` },
      y: { min: 0, format: (value: number) => `${value} h` },
      annotations: [{ y: LIMIT, color: C.slate }],
    },
  },
  side: {
    title: 'Time to merge',
    config: {
      type: donut,
      data: [
        { name: 'One day', value: day, color: tint(C.slate, 45) },
        { name: 'Two', value: two, color: C.slate },
        { name: 'Longer', value: slow.length, color: C.violet },
      ],
      center: { label: 'merged' },
      gap: 3,
      cornerRadius: 4,
    },
  },
})
