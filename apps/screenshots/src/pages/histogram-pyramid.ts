import { histogram } from '@tabler/charts'
import { C, definePage } from '../page.ts'

// A made-up town of about 56,000 people, by age in ten-year bins.
const AGES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90]
const people = (counts: readonly number[]) =>
  AGES.map((from, i) => ({ from, to: from + 10, value: counts[i] ?? 0 }))

export default definePage({
  title: 'Who lives in the town',
  subtitle: 'Women and men by age',
  width: 600,
  config: {
    type: histogram,
    orientation: 'horizontal',
    data: [
      {
        name: 'Women',
        values: people([2380, 2510, 2890, 3620, 3940, 3270, 3410, 2760, 1480, 420]),
        color: C.rose,
      },
      {
        name: 'Men',
        values: people([2510, 2640, 3010, 3740, 3980, 3180, 3050, 2090, 820, 140]),
        color: C.blue,
      },
    ],
    gap: 3,
    radius: 3,
    aspectRatio: 1.45,
  },
})
