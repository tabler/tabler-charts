import { area } from '@tabler/charts'
// Enables `zoom` and `view`.
import '@tabler/charts/zoom'
import { C, definePage } from '../page.ts'

// A made-up website: 120 days of traffic, the same on every run.
const DAYS = 120
const labels = Array.from({ length: DAYS }, (_, day) => Date.UTC(2026, 5, 3 + day))
const wave = (day: number, base: number, swing: number) =>
  Math.round(
    base + swing * Math.sin(day / 9) + (swing / 2) * Math.sin(day * 0.9) + day * (base / 400),
  )

export default definePage({
  title: 'Website traffic',
  subtitle: 'Zoomed in to the last 30 of 120 days: wheel, pinch, drag or the buttons',
  width: 760,
  config: {
    type: area,
    data: {
      labels,
      series: [
        { name: 'Visitors', values: labels.map((_, day) => wave(day, 1800, 420)), color: C.blue },
        {
          name: 'Sign-ups',
          values: labels.map((_, day) => wave(day + 14, 700, 160)),
          color: C.coral,
        },
      ],
    },
    x: { type: 'time', utc: true },
    y: { format: { notation: 'compact' } },
    aspectRatio: 2.1,
    zoom: true,
    view: { start: DAYS - 30, end: DAYS - 1 },
  },
})
