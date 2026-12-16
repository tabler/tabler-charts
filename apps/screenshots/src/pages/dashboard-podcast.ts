import { bar, line } from '@tabler/charts'
import { dashboard, last, mean, num, sum } from '../dashboard.ts'
import { C, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up podcast: the newest episode in rose against the five before it,
// day by day since each came out.
const random = seeded(127)
const DAYS = Array.from({ length: 15 }, (_, day) => day)
const episode = (reach: number, speed: number) => {
  let total = 0
  return DAYS.map((day) => {
    if (day > 0) total += reach * (1 - speed) * speed ** (day - 1) * (0.9 + random() * 0.2)
    return Math.round(total)
  })
}
const before = [9400, 10300, 8800, 11200, 12100].map((reach) => episode(reach, 0.76))
const newest = episode(15800, 0.78)
// First two weeks of the last twelve episodes; the six on the chart come last.
const plays = [7100, 7600, 6900, 8200, 8700, 8500, ...before.map(last), last(newest)]
const finished = plays.map((_, i) => 61 + i * 0.7 + random() * 4)
const followers = plays.map((_, i) => Math.round(18200 + i * 640 + random() * 300))
const minutes = [42, 38, 51, 45, 39, 47, 44, 52, 36, 48, 41, 46]
const total = last(newest)

export default dashboard({
  title: 'Podcast',
  subtitle: 'Episode 48, two weeks after it came out',
  tiles: [
    {
      name: 'Plays in two weeks',
      value: num(total),
      note: `${num(mean(plays.slice(0, -1)))} for the 11 before`,
      data: plays,
      variant: 'bar',
      color: C.rose,
    },
    {
      name: 'Listened to the end',
      value: `${num(last(finished))}%`,
      note: `${num(mean(finished))}% on average`,
      data: finished,
      color: C.slate,
    },
    {
      name: 'Followers',
      value: num(last(followers)),
      note: `+${num(last(followers) - (followers[0] as number))} in 12 episodes`,
      data: followers,
      variant: 'area',
      color: C.slate,
    },
    {
      name: 'Episode length',
      value: `${last(minutes)} min`,
      note: `${num(sum(minutes) / minutes.length)} min on average`,
      data: minutes,
      color: C.slate,
    },
  ],
  main: {
    title: 'Plays since release, episodes 43 to 48',
    config: {
      type: line,
      data: {
        labels: DAYS,
        series: [
          ...before.map((values, i) => ({
            name: `Episode ${43 + i}`,
            values,
            color: tint(C.slate, 55),
            width: 1.5,
          })),
          { name: 'Episode 48', values: newest, color: C.rose, width: 2.5 },
        ],
      },
      x: { format: (day: string | number | Date) => `Day ${day}` },
      y: { zero: true, format: { notation: 'compact' } },
      legend: false,
      aspectRatio: 1.95,
    },
  },
  side: {
    title: 'Plays by app',
    config: {
      type: bar,
      orientation: 'horizontal',
      data: {
        labels: ['Spotify', 'Apple', 'YouTube', 'Website', 'Other'],
        series: [
          {
            name: 'Plays',
            values: [0.43, 0.27, 0.16, 0.08, 0.06].map((share) => Math.round(total * share)),
            color: C.slate,
          },
        ],
      },
      // Room for the value after the longest bar.
      y: { show: false, grid: false, nice: false, max: total * 0.6 },
      valueLabels: { format: { notation: 'compact', maximumFractionDigits: 1 } },
      legend: false,
      maxBarWidth: 16,
      aspectRatio: 0.93,
    },
  },
  hover: { x: 0.5, y: 0.28 },
})
