import { area } from '@tabler/charts'
import { C, definePage } from '../page.ts'

/** Daily visibility (a share of AI answers) and the day each action shipped. */
const DAY = 86_400_000
const start = Date.UTC(2026, 9, 23)
const labels = Array.from({ length: 34 }, (_, i) => start + i * DAY)
const actions = [
  { day: 5, name: 'FAQ page' },
  { day: 13, name: 'Schema markup' },
  { day: 18, name: 'Pricing table' },
  { day: 25, name: 'Reviews' },
]
// Flat until the first action, then each one lifts the curve a little.
const values = labels.map((_, i) => {
  const lift = actions.reduce(
    (sum, a) => sum + 0.008 * Math.min(1, Math.max(0, (i - a.day) / 5)),
    0,
  )
  return Math.round((0.152 + lift + 0.0006 * Math.sin(i * 1.7)) * 10_000) / 10_000
})

export default definePage({
  title: 'Visibility since the first action',
  subtitle: 'Share of AI answers that mention the brand, Oct 23 – Nov 25',
  width: 760,
  config: {
    type: area,
    data: { labels, series: [{ name: 'Visibility', values }] },
    x: { type: 'time', utc: true },
    y: { format: { style: 'percent', maximumFractionDigits: 1 }, min: 0.14, max: 0.19 },
    fill: 'gradient',
    curve: 'monotone',
    points: 'none',
    legend: false,
    annotations: actions.map((a) => ({
      x: labels[a.day] as number,
      y: values[a.day] as number,
      label: a.name,
      stem: true,
      badge: true,
      color: C.green,
    })),
    valueLabels: { badge: true },
    aspectRatio: 2,
  },
  // Stems and rings follow the series; the status dots stay green.
  style: { '--tc-color-1': C.blue, '--tc-annotation-line-color': C.blue },
})
