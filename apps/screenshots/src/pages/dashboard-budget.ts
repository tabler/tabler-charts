import { bar, sankey } from '@tabler/charts'
import { dashboard, last, mean, num, sum } from '../dashboard.ts'
import { C, MONTHS, tint } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up household in a month: gray for what is spent, green for what stays.
const random = seeded(101)
const FLOWS: [from: string, to: string, value: number][] = [
  ['Salary', 'Income', 5200],
  ['Freelance', 'Income', 1150],
  ['Income', 'Housing', 1900],
  ['Income', 'Food', 840],
  ['Income', 'Transport', 420],
  ['Income', 'Leisure', 610],
  ['Income', 'Other', 530],
  ['Income', 'Savings', 2050],
]
const flow = (name: string) => FLOWS.find(([, to]) => to === name)?.[2] as number
const income = 6350
const saved = flow('Savings')
// Eleven months before, ending in the one on the picture.
const year = (end: number, swing: number, growth: number) => [
  ...Array.from({ length: 11 }, (_, month) =>
    Math.round(end * (1 - growth * (1 - month / 11)) + (random() - 0.5) * swing),
  ),
  end,
]
const incomes = year(income, 420, 0.08)
const spending = year(income - saved, 620, -0.06)
const savings = incomes.map((value, month) => value - (spending[month] as number))
const rate = savings.map((value, month) => (value / (incomes[month] as number)) * 100)
const usd = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

export default dashboard({
  title: 'Household budget',
  subtitle: 'October 2026, with the twelve months up to it',
  tiles: [
    {
      name: 'Income',
      value: `$${num(income)}`,
      note: `$${num(mean(incomes))} on average`,
      data: incomes,
      color: C.slate,
    },
    {
      name: 'Spending',
      value: `$${num(last(spending))}`,
      note: `$${num(mean(spending))} on average`,
      data: spending,
      color: C.slate,
    },
    {
      name: 'Saved',
      value: `$${num(saved)}`,
      note: `$${num(sum(savings))} in twelve months`,
      data: savings,
      variant: 'bar',
      color: C.green,
    },
    {
      name: 'Savings rate',
      value: `${num(last(rate))}%`,
      note: `${num(mean(rate))}% on average`,
      data: rate,
      color: C.green,
    },
  ],
  main: {
    title: 'Where the money goes',
    config: {
      type: sankey,
      data: {
        nodes: [
          { name: 'Salary', color: C.slate },
          { name: 'Freelance', color: C.slate },
          { name: 'Income', color: C.ink },
          { name: 'Housing', color: C.slate },
          { name: 'Food', color: C.slate },
          { name: 'Transport', color: C.slate },
          { name: 'Leisure', color: C.slate },
          { name: 'Other', color: C.slate },
          { name: 'Savings', color: C.green },
        ],
        links: FLOWS.map(([from, to, value]) => ({ from, to, value })),
      },
      format: usd,
      legend: false,
      nodeWidth: 8,
      nodePadding: 14,
      padding: { top: 8, right: 4, bottom: 4, left: 4 },
      aspectRatio: 1.95,
    },
  },
  side: {
    title: 'Saved in the last six months',
    config: {
      type: bar,
      data: {
        labels: MONTHS.slice(4, 10),
        series: [{ name: 'Saved', values: savings.slice(-6), color: tint(C.green, 75) }],
      },
      y: { ticks: 4, format: { ...usd, notation: 'compact', maximumFractionDigits: 1 } },
      legend: false,
      radius: 2,
      aspectRatio: 0.93,
    },
  },
})
