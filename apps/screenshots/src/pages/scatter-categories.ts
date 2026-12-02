import { scatter } from '@tabler/charts'
import { C, definePage } from '../page.ts'
import { seeded } from '../random.ts'

// Made-up measurements: a dozen page loads per page and device, each a point
// over its page's name.
const PAGES = ['Home', 'Search', 'Product', 'Cart', 'Checkout']
const random = seeded(7)
const loads = (base: readonly number[], spread: number) =>
  PAGES.flatMap((name, i) =>
    Array.from({ length: 12 }, () => ({
      x: name,
      y: Math.round((base[i] ?? 1) * 1000 + (random() + random() - 1) * spread),
    })),
  )

export default definePage({
  title: 'Page load time by page',
  subtitle: 'Every measured load of one day, as a point over its page',
  width: 720,
  config: {
    type: scatter,
    data: {
      labels: PAGES,
      series: [
        { name: 'Desktop', color: C.blue, points: loads([0.9, 1.3, 1.6, 1.1, 1.9], 500) },
        { name: 'Mobile', color: C.coral, points: loads([1.5, 2.1, 2.6, 1.8, 3.1], 800) },
      ],
    },
    radius: 5,
    y: { zero: true, format: (v: number) => `${v / 1000} s` },
    aspectRatio: 2.1,
  },
})
