import { type Annotation, area, Chart } from '@tabler/charts'
import type { Demo } from '../demo.ts'

/** Daily visibility (a share of answers) and the day each action shipped. */
const days = 34
const start = Date.UTC(2026, 9, 23)
const labels = Array.from({ length: days }, (_, i) => new Date(start + i * 86_400_000))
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
  return 0.152 + lift + 0.0006 * Math.sin(i * 1.7)
})

export const eventsDemo: Demo = {
  id: 'events',
  title: 'Event markers',
  description:
    'Point annotations with stem: true and badge: true mark when something happened: a line down to the axis, a ring on the series and the label in a pill with a status dot. valueLabels: { badge: true } puts the current value in a pill of the series color.',
  mount(el, controls) {
    let markers = true
    let badge = true
    const annotations = (): Annotation[] =>
      actions.map((a) => ({
        x: labels[a.day] as Date,
        y: values[a.day] as number,
        label: a.name,
        stem: markers,
        badge: markers,
        color: 'var(--tc-color-3)',
        class: 'demo-event',
      }))
    const chart = new Chart(el, {
      type: area,
      title: 'Visibility since the first action',
      data: { labels, series: [{ name: 'Visibility', values }] },
      x: { type: 'time', utc: true },
      y: { format: { style: 'percent', maximumFractionDigits: 1 }, min: 0.145, max: 0.19 },
      fill: 'gradient',
      curve: 'monotone',
      points: 'none',
      legend: false,
      annotations: annotations(),
      valueLabels: { badge },
      locale: 'en-US',
      aspectRatio: 2.4,
    })
    controls.select('Markers', ['stem + badge', 'dots'] as const, 'stem + badge', (value) => {
      markers = value === 'stem + badge'
      chart.update({ annotations: annotations() })
    })
    controls.select('Current value', ['badge', 'text', 'off'] as const, 'badge', (value) => {
      badge = value === 'badge'
      chart.update({ valueLabels: value !== 'off' && { badge } })
    })
  },
}
