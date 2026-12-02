import { Chart, type RangeBarItem, rangeBar } from '@tabler/charts'
import type { Demo } from '../demo.ts'

/** A release roadmap: one phase per row, some of them overlapping. */
const ROADMAP: RangeBarItem[] = [
  { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
  { name: 'Design', from: '2026-02-01', to: '2026-03-15' },
  { name: 'Development', from: '2026-03-01', to: '2026-05-20' },
  { name: 'Testing', from: '2026-05-01', to: '2026-06-10' },
  { name: 'Launch', from: '2026-06-10', to: '2026-06-24', color: 'var(--tc-color-6)' },
]

/** Who is on call: ranges with the same name share a row. */
const ON_CALL: RangeBarItem[] = [
  { name: 'Ada', from: '2026-03-02', to: '2026-03-09' },
  { name: 'Grace', from: '2026-03-09', to: '2026-03-16' },
  { name: 'Linus', from: '2026-03-16', to: '2026-03-23' },
  { name: 'Ada', from: '2026-03-23', to: '2026-03-30' },
  { name: 'Grace', from: '2026-03-30', to: '2026-04-06' },
]

/** Yearly salary bands in thousands of USD: floating bars on a number axis. */
const SALARIES: RangeBarItem[] = [
  { name: 'Junior', from: 48, to: 72 },
  { name: 'Mid', from: 65, to: 98 },
  { name: 'Senior', from: 90, to: 140 },
  { name: 'Staff', from: 125, to: 185 },
  { name: 'Principal', from: 160, to: 240 },
]

const SETS = {
  Roadmap: {
    data: ROADMAP,
    title: 'Release roadmap',
    x: { type: 'time', utc: true },
    annotations: [{ x: '2026-04-08', label: 'Today' }],
  },
  'On call': {
    data: ON_CALL,
    title: 'On-call rota',
    x: { type: 'time', utc: true },
    annotations: [],
  },
  'Salary bands': {
    data: SALARIES,
    title: 'Salary bands',
    x: { format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }, title: 'k USD' },
    annotations: [],
  },
} as const

export const rangeBarDemo: Demo = {
  id: 'range-bar',
  title: 'Range bar (timeline)',
  description:
    "One row per name with a bar from its start to its end: a roadmap or a rota on a time axis (x: { type: 'time' }), or floating bars on a number axis. Ranges with the same name share a row, an annotation marks a moment (x) or a row (y), and a bar's own color sets it apart.",
  mount(el, controls) {
    const chart = new Chart(el, {
      type: rangeBar,
      ...SETS.Roadmap,
      locale: 'en-US',
      aspectRatio: 2.6,
    })

    controls.select('Data', Object.keys(SETS) as (keyof typeof SETS)[], 'Roadmap', (name) =>
      chart.update(SETS[name]),
    )
    controls.range('Radius', { min: 0, max: 12, step: 1, value: 4 }, (radius) =>
      chart.update({ radius }),
    )
    controls.range('Max bar width', { min: 6, max: 40, step: 2, value: 24 }, (maxBarWidth) =>
      chart.update({ maxBarWidth }),
    )
    controls.select('Value labels', ['off', 'on'] as const, 'off', (value) =>
      chart.update({ valueLabels: value === 'on' }),
    )
  },
}
