import { line } from '@tabler/charts'
import { C, definePage } from '../page.ts'
import { seeded } from '../random.ts'

// Made-up traffic of an API, a point a minute up to now.
const MINUTE = 60_000
const now = Date.UTC(2026, 11, 16, 14, 30)
const labels = Array.from({ length: 46 }, (_, i) => now - (45 - i) * MINUTE)
const random = seeded(7)
const series = (base: number, swing: number) =>
  labels.map((_, i) => Math.round(base + swing * Math.sin(i / 7) + (random() - 0.5) * swing * 0.6))

export default definePage({
  title: 'Live requests',
  subtitle: 'Requests per second by region, last 45 minutes',
  width: 720,
  config: {
    type: line,
    data: {
      labels,
      series: [
        { name: 'Europe', values: series(820, 90), color: C.blue },
        { name: 'Americas', values: series(540, 60), color: C.teal },
        { name: 'Asia', values: series(290, 40), color: C.amber },
      ],
    },
    x: { type: 'time', utc: true },
    y: { min: 0 },
    curve: 'monotone',
    points: 'pulse',
    aspectRatio: 2,
  },
  // One beat of the rings, after the lines came in: the loop has no seam.
  gif: { from: 2000, to: 4000 },
})
