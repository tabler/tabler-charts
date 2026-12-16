import { bar, line } from '@tabler/charts'
import { change, dashboard, daysFrom, mean, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up website over four weeks, with a product launch in the third one.
const random = seeded(31)
const DAYS = daysFrom(Date.UTC(2026, 10, 2), 28)
const week = [1, 1.06, 1.08, 1.03, 0.94, 0.66, 0.62]
const visitors = DAYS.map((_, day) => {
  const launch = day >= 16 ? 2100 * Math.exp(-(day - 16) / 3.2) : 0
  return Math.round(2900 * (week[day % 7] as number) * (1 + day * 0.008) + launch + random() * 260)
})
const before = DAYS.map((_, day) => Math.round(2720 * (week[day % 7] as number) + random() * 260))
const views = visitors.map((count) => Math.round(count * (2.5 + random() * 0.4)))
const seconds = DAYS.map((_, day) => Math.round(128 + day * 0.9 + random() * 16))
const bounce = DAYS.map((_, day) => 44 - day * 0.16 + random() * 3)

const time = Math.round(mean(seconds))
const total = sum(visitors)
const SOURCES: [name: string, share: number][] = [
  ['Search', 0.41],
  ['Direct', 0.24],
  ['Newsletter', 0.15],
  ['Social', 0.12],
  ['Referrals', 0.08],
]

export default dashboard({
  title: 'Website traffic',
  subtitle: '2 to 29 November 2026, against the four weeks before',
  tiles: [
    {
      name: 'Visitors',
      value: num(total),
      note: `${change(sum(before), total)} on last period`,
      trend: 'up',
      data: visitors,
      variant: 'area',
      color: C.blue,
    },
    {
      name: 'Page views',
      value: num(sum(views)),
      note: `${num(sum(views) / total, 1)} per visitor`,
      data: views,
      variant: 'bar',
      color: C.violet,
    },
    {
      name: 'Time on site',
      value: `${Math.floor(time / 60)}m ${String(time % 60).padStart(2, '0')}s`,
      note: `best day ${Math.floor(Math.max(...seconds) / 60)}m ${String(Math.max(...seconds) % 60).padStart(2, '0')}s`,
      data: seconds,
      color: C.teal,
    },
    {
      name: 'Bounce rate',
      value: `${num(mean(bounce), 1)}%`,
      note: `lowest ${num(Math.min(...bounce), 1)}%`,
      data: bounce,
      color: C.coral,
    },
  ],
  main: {
    title: 'Visitors by day',
    config: {
      type: line,
      data: {
        labels: DAYS,
        series: [
          { name: 'This period', values: visitors, color: C.blue },
          { name: 'Last period', values: before, color: C.slate, dash: 4 },
        ],
      },
      x: { type: 'time', utc: true },
      y: { zero: true, format: { notation: 'compact' } },
      annotations: [{ x: DAYS[16] as number, label: 'Launch', color: C.amber }],
    },
  },
  side: {
    title: 'Visitors by source',
    config: {
      type: bar,
      orientation: 'horizontal',
      data: {
        labels: SOURCES.map(([name]) => name),
        series: [
          {
            name: 'Visitors',
            values: SOURCES.map(([, share]) => Math.round(total * share)),
            color: C.blue,
          },
        ],
      },
      // Room for the value after the longest bar.
      y: { show: false, grid: false, nice: false, max: total * 0.6 },
      valueLabels: { format: { notation: 'compact', maximumFractionDigits: 1 } },
      legend: false,
      maxBarWidth: 18,
      aspectRatio: 0.95,
    },
  },
  hover: { x: 0.7, y: 0.45 },
})
