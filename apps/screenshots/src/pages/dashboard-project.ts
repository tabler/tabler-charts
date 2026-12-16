import { gauge, rangeBar } from '@tabler/charts'
import { dashboard, last, mean, num, sum } from '../dashboard.ts'
import { C, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up office move: done work in gray, the work under way in teal.
const random = seeded(97)
const WEEKS = Array.from({ length: 16 }, (_, week) => week)
const closed = WEEKS.map((week) => Math.round(5 + week * 0.35 + random() * 5))
const SCOPE = 196
const open = WEEKS.map((week) => SCOPE - sum(closed.slice(0, week + 1)))
const spent = WEEKS.map((week) => 2.1 + week * 0.17 + random() * 1.6)
const hours = WEEKS.map(() => Math.round(128 + random() * 46))
const BUDGET = 92
const done = Math.round((sum(closed) / SCOPE) * 100)

export default dashboard({
  title: 'Office move',
  subtitle: 'Week 16 of 26, January to June 2026',
  tiles: [
    {
      name: 'Tasks done',
      value: `${sum(closed)} of ${SCOPE}`,
      note: `${num(mean(closed))} a week`,
      data: closed,
      variant: 'bar',
      color: C.teal,
    },
    {
      name: 'Tasks left',
      value: String(last(open)),
      note: `from ${SCOPE} in January`,
      data: open,
      color: C.slate,
    },
    {
      name: 'Spent',
      value: `€${num(sum(spent), 1)}K`,
      note: `${num((sum(spent) / BUDGET) * 100)}% of the €${BUDGET}K budget`,
      data: spent,
      variant: 'bar',
      color: C.slate,
    },
    {
      name: 'Team hours',
      value: num(sum(hours)),
      note: `${num(mean(hours))} a week`,
      data: hours,
      color: C.slate,
    },
  ],
  main: {
    title: 'Schedule',
    config: {
      type: rangeBar,
      data: [
        { name: 'Planning', from: '2026-01-05', to: '2026-02-06', color: tint(C.slate, 60) },
        { name: 'Permits', from: '2026-01-26', to: '2026-03-06', color: tint(C.slate, 60) },
        { name: 'Building work', from: '2026-03-02', to: '2026-05-08', color: C.teal },
        { name: 'Network', from: '2026-04-06', to: '2026-05-15', color: C.teal },
        { name: 'Furniture', from: '2026-05-04', to: '2026-06-05', color: tint(C.teal, 35) },
        { name: 'Moving in', from: '2026-06-01', to: '2026-06-26', color: tint(C.teal, 35) },
      ],
      x: { type: 'time', utc: true },
      annotations: [{ x: '2026-04-24', label: 'Today', color: C.ink }],
      aspectRatio: 1.95,
    },
  },
  side: {
    title: 'Progress',
    config: {
      type: gauge,
      data: { name: 'Tasks done', value: done, color: C.teal },
      thickness: 14,
      cornerRadius: 7,
      center: { value: `${done}%`, label: 'of tasks done' },
      format: (value: number) => `${value}%`,
    },
  },
})
