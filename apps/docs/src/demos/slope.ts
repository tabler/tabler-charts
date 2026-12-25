import { Chart, type SlopeOptions, slope } from '@tabler/charts'
import type { Demo } from '../demo.ts'

type Data = SlopeOptions['data']

const SETS = {
  'Browser share (%)': {
    labels: ['2019', '2024'],
    series: [
      { name: 'Chrome', values: [58, 65] },
      { name: 'Safari', values: [17, 19] },
      { name: 'Firefox', values: [9, 3] },
      { name: 'Edge', values: [4, 5] },
    ],
  },
  'Latency by region (ms)': {
    labels: ['Before', 'After'],
    series: [
      { name: 'Virginia', values: [82, 77] },
      { name: 'Oregon', values: [104, 99] },
      { name: 'Frankfurt', values: [96, 91] },
      { name: 'London', values: [92, 90] },
      { name: 'Singapore', values: [148, 139] },
      { name: 'Tokyo', values: [139, 128] },
      { name: 'São Paulo', values: [131, 172] },
    ],
  },
  'Customers by plan, three years': {
    labels: ['2021', '2023', '2025'],
    series: [
      { name: 'Free', values: [820, 760, 610] },
      { name: 'Pro', values: [310, 480, 690] },
      { name: 'Team', values: [90, 210, 340] },
    ],
  },
} satisfies Record<string, Data>
type SetName = keyof typeof SETS

const randomized = ({ labels, series }: Data): Data => ({
  ...(labels ? { labels } : {}),
  series: series.map((s) => ({
    ...s,
    values: s.values.map((v) => Math.round((v ?? 0) * (0.7 + Math.random() * 0.6))),
  })),
})

export const slopeDemo: Demo = {
  id: 'slope',
  title: 'Slope',
  description:
    'Two moments side by side, and a straight line per series between its values there: the directions and the crossings tell what changed. The values stand at the ends of the lines and the name after the last one, so there is no value axis and no legend. change writes how much each line changed, and highlight names the lines that matter while the others step back. Hovering picks a whole line, and so do the arrow keys. Three or four moments work too; past that, a line chart reads better.',
  mount(el, controls) {
    let set: SetName = 'Browser share (%)'
    const chart = new Chart(el, {
      type: slope,
      data: SETS[set],
      change: true,
      locale: 'en-US',
      aspectRatio: 1.8,
      title: set,
    })

    controls.select('Data', Object.keys(SETS) as SetName[], set, (value) => {
      set = value
      chart.update({ data: SETS[set], title: value })
    })
    controls.button('Random values', () => chart.setData(randomized(SETS[set])))
    controls.select('Change', ['value', 'percent', 'off'] as const, 'value', (value) =>
      chart.update({ change: value === 'percent' ? { percent: true } : value === 'value' }),
    )
    controls.select('Highlight', ['none', 'first line', 'last line'] as const, 'none', (value) => {
      const names = SETS[set].series.map((s) => s.name)
      const name = value === 'first line' ? names[0] : value === 'last line' ? names.at(-1) : null
      chart.update({ highlight: name ? [name] : [] })
    })
    controls.range('Point radius', { min: 0, max: 8, step: 1, value: 4 }, (pointRadius) =>
      chart.update({ pointRadius }),
    )
    controls.select('Legend', ['off', 'on'] as const, 'off', (value) =>
      chart.update({ legend: value === 'on' }),
    )
  },
}
