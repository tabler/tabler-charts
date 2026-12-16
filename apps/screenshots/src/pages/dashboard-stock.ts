import { line, treemap } from '@tabler/charts'
import { dashboard, daysFrom, last, mean, num, sum } from '../dashboard.ts'
import { C } from '../page.ts'
import { seeded } from '../random.ts'

// A made-up coffee roaster's store room: stock falls day by day and jumps
// with each delivery. Coral only marks the level to order at.
const random = seeded(113)
const DAYS = daysFrom(Date.UTC(2026, 9, 5), 56)
const ORDER_AT = 400
const CAPACITY = 1600
let left = 1180
const used: number[] = []
const delivered: number[] = []
const stock = DAYS.map((_, day) => {
  const weekend = day % 7 > 4
  const out = weekend ? 0 : Math.round(38 + random() * 26)
  const delivery = [20, 39].includes(day) ? 920 : 0
  used.push(out)
  delivered.push(delivery)
  left += delivery - out
  return left
})
const lasts = stock.map((value) => value / (sum(used) / DAYS.length))
const value = stock.map((kilos) => kilos * 8.4)
const total = last(stock)

// Grays dark enough for white labels in both color modes.
const gray = (percent: number) => `color-mix(in oklab, ${C.slate} ${percent}%, #2b3442)`
const BEANS: [group: string, color: string, items: [name: string, share: number][]][] = [
  [
    'Arabica',
    gray(35),
    [
      ['Brazil', 0.3],
      ['Ethiopia', 0.2],
      ['Colombia', 0.16],
    ],
  ],
  [
    'Robusta',
    gray(60),
    [
      ['Vietnam', 0.14],
      ['Uganda', 0.08],
    ],
  ],
  ['Decaf', gray(80), [['Peru', 0.12]]],
]

export default dashboard({
  title: 'Coffee bean stock',
  subtitle: '5 October to 29 November 2026',
  tiles: [
    {
      name: 'In stock',
      value: `${num(total)} kg`,
      note: `${num((total / CAPACITY) * 100)}% of the store room`,
      data: stock,
      variant: 'area',
      color: C.ink,
    },
    {
      name: 'Used',
      value: `${num(sum(used))} kg`,
      note: `${num(mean(used.filter(Boolean)))} kg a working day`,
      data: used,
      variant: 'bar',
      color: C.slate,
    },
    {
      name: 'Lasts for',
      value: `${num(last(lasts))} days`,
      note: `lowest ${num(Math.min(...lasts))} days`,
      data: lasts,
      color: C.slate,
    },
    {
      name: 'Stock value',
      value: `€${num(last(value))}`,
      note: `€${num(mean(value))} on average`,
      data: value,
      color: C.slate,
    },
  ],
  main: {
    title: 'Stock by day, kg',
    config: {
      type: line,
      data: { labels: DAYS, series: [{ name: 'Beans in stock', values: stock, color: C.ink }] },
      area: true,
      curve: 'step',
      x: { type: 'time', utc: true },
      y: { min: 0, max: CAPACITY, format: (kilos: number) => num(kilos) },
      annotations: [{ y: ORDER_AT, label: 'Order more', color: C.coral }],
      legend: false,
      aspectRatio: 1.95,
    },
  },
  side: {
    title: 'What is in stock',
    config: {
      type: treemap,
      data: BEANS.map(([name, color, items]) => ({
        name,
        color,
        children: items.map(([item, share]) => ({ name: item, value: Math.round(total * share) })),
      })),
      format: (kilos: number) => `${num(kilos)} kg`,
      legend: false,
      gap: 3,
      radius: 4,
      aspectRatio: 0.93,
    },
  },
  hover: { x: 0.45, y: 0.3 },
})
