import { bar } from '@tabler/charts'
import { C, definePage } from '../page.ts'

/** Three weeks of a shop: the price moves, and the units sold answer it. */
const PRICE = [
  24, 24, 23, 22, 22, 21, 19, 18, 18, 19, 21, 22, 24, 25, 26, 26, 25, 23, 22, 20, 19,
]
const SOLD = [
  310, 325, 350, 372, 365, 410, 468, 492, 480, 455, 402, 380, 330, 298, 275, 262, 290, 345, 376,
  430, 462,
]

export default definePage({
  title: 'Units sold and price',
  subtitle: 'A shop in the first three weeks of June: every price is labelled, also over the bars',
  width: 800,
  config: {
    type: bar,
    data: {
      labels: PRICE.map((_, day) => String(day + 1)),
      series: [
        { name: 'Units sold', color: C.slate, values: SOLD, valueLabels: false },
        { name: 'Price', type: 'line', axis: 'y2', color: C.coral, values: PRICE },
      ],
    },
    curve: 'linear',
    points: 'all',
    radius: 2,
    // Every point of the line keeps its label where it crosses the bars.
    valueLabels: { points: 'all', overMarks: true },
    y: { ticks: 4, title: 'Units sold' },
    y2: {
      min: 0,
      max: 40,
      ticks: 4,
      title: 'Price',
      format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
    },
    aspectRatio: 2.1,
  },
})
