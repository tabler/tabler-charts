import { bar, radar } from '@tabler/charts'
import { dashboard, last, mean, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up runner's fifteen weeks up to a marathon: every fourth week is
// easier, and the last two taper off.
const random = seeded(19)
const WEEKS = Array.from({ length: 15 }, (_, week) => week + 1)
const load = WEEKS.map((week) => {
  if (week === 14) return 0.62
  if (week === 15) return 0.4
  return (0.62 + week * 0.032) * (week % 4 === 0 ? 0.76 : 1)
})
const km = (base: number) =>
  load.map((share) => Math.round(base * share * (0.93 + random() * 0.14)))
const easy = km(34)
const long = km(26)
const fast = km(13)
const weekly = WEEKS.map((_, i) => (easy[i] as number) + (long[i] as number) + (fast[i] as number))
const pace = WEEKS.map((week) => 338 - week * 2 + random() * 5)
const pulse = WEEKS.map((week) => 54 - week * 0.35 + random() * 1.6)
const clock = (seconds: number) =>
  `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`

export default dashboard({
  title: 'Marathon training',
  subtitle: 'Fifteen weeks to the start line, June to September 2026',
  tiles: [
    {
      name: 'Distance',
      value: `${num(sum(weekly))} km`,
      note: `${num(mean(weekly))} km a week`,
      data: weekly,
      variant: 'area',
      color: C.teal,
    },
    {
      name: 'Longest run',
      value: `${Math.max(...long)} km`,
      note: `in week ${long.indexOf(Math.max(...long)) + 1}`,
      data: long,
      variant: 'bar',
      color: C.blue,
    },
    {
      name: 'Easy pace',
      value: `${clock(last(pace))} /km`,
      note: `from ${clock(pace[0] as number)} in week 1`,
      trend: 'up',
      data: pace,
      color: C.amber,
    },
    {
      name: 'Resting heart rate',
      value: `${num(last(pulse))} bpm`,
      note: `from ${num(pulse[0] as number)} in week 1`,
      trend: 'up',
      data: pulse,
      color: C.coral,
    },
  ],
  main: {
    title: 'Kilometers by week',
    config: {
      type: bar,
      data: {
        labels: WEEKS,
        series: [
          { name: 'Easy runs', values: easy, color: C.teal },
          { name: 'Long run', values: long, color: C.blue },
          { name: 'Speed work', values: fast, color: C.amber },
        ],
      },
      stacked: true,
      x: { format: (label: string | number | Date) => `W${label}` },
      y: { format: (value: number) => `${value} km` },
      radius: 3,
    },
  },
  side: {
    title: 'Fitness profile',
    config: {
      type: radar,
      data: {
        labels: ['Stamina', 'Speed', 'Power', 'Rest', 'Form'],
        series: [
          { name: 'Week 15', values: [91, 74, 66, 82, 78], color: C.teal },
          { name: 'Week 1', values: [58, 60, 52, 64, 55], color: C.slate, dash: 4, fill: false },
        ],
      },
      r: { min: 0, max: 100, show: false, ticks: 4 },
    },
  },
  hover: { x: 0.45, y: 0.3 },
})
