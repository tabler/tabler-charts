import { bar } from '@tabler/charts'
import { dashboard, last, num } from '../dashboard.ts'
import { C, tint } from '../page.ts'

// A made-up yearly staff survey: agreement in blue, the rest in grays.
const STATEMENTS: [string, agree: number, neutral: number, disagree: number][] = [
  ['Clear goals', 81, 11, 8],
  ['Helpful manager', 74, 15, 11],
  ['Good teamwork', 72, 18, 10],
  ['Room to grow', 55, 24, 21],
  ['Fair workload', 49, 22, 29],
  ['Fair pay', 43, 25, 32],
]
const column = (index: 1 | 2 | 3) => STATEMENTS.map((row) => row[index])
const agreed = Math.round(column(1).reduce((a, b) => a + b, 0) / STATEMENTS.length)
// Yearly results from 2017 on; the last ones are this year's.
const answers = [61, 64, 63, 68, 72, 71, 75, 78, 82]
const agreement = [51, 52, 55, 54, 58, 57, 59, 61, agreed]
const recommend = [12, 15, 14, 19, 23, 21, 26, 29, 34]
const leaving = [17, 16, 16, 13, 14, 15, 12, 11, 9]

export default dashboard({
  title: 'Staff survey',
  subtitle: '2025, with the results since 2017',
  tiles: [
    {
      name: 'Took part',
      value: `${last(answers)}%`,
      note: `from ${answers[0]}% in 2017`,
      data: answers,
      variant: 'bar',
      color: C.slate,
    },
    {
      name: 'Agree on average',
      value: `${agreed}%`,
      note: `from ${agreement[0]}% in 2017`,
      data: agreement,
      color: C.blue,
    },
    {
      name: 'Would recommend us',
      value: `+${last(recommend)}`,
      note: 'net score, −100 to 100',
      data: recommend,
      color: C.slate,
    },
    {
      name: 'Plan to leave',
      value: `${last(leaving)}%`,
      note: `from ${num(leaving[0] as number)}% in 2017`,
      data: leaving,
      color: C.slate,
    },
  ],
  main: {
    title: 'Answers by statement',
    config: {
      type: bar,
      orientation: 'horizontal',
      data: {
        labels: STATEMENTS.map(([statement]) => statement),
        series: [
          { name: 'Agree', values: column(1), color: C.blue },
          { name: 'Neutral', values: column(2), color: tint(C.slate, 40) },
          { name: 'Disagree', values: column(3), color: C.slate },
        ],
      },
      stacked: true,
      y: { max: 100, format: (value: number) => `${value}%` },
      radius: 3,
      maxBarWidth: 18,
    },
  },
  side: {
    title: 'Agreement by team',
    config: {
      type: bar,
      orientation: 'horizontal',
      data: {
        labels: ['Product', 'Design', 'Sales', 'Support', 'Finance'],
        series: [{ name: 'Agree', values: [71, 68, 63, 56, 52], color: tint(C.blue, 75) }],
      },
      // Room for the value after the longest bar.
      y: { show: false, grid: false, nice: false, max: 95 },
      valueLabels: { format: (value: number) => `${value}%` },
      legend: false,
      maxBarWidth: 18,
      aspectRatio: 0.95,
    },
  },
  hover: { x: 0.5, y: 0.62 },
})
