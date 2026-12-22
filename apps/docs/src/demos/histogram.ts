import { Chart, histogram } from '@tabler/charts'
import type { Demo } from '../demo.ts'

/** `count` values around `mean`, most of them within `spread` of it. */
const bell = (count: number, mean: number, spread: number): number[] =>
  Array.from({ length: count }, () => {
    const sum = Math.random() + Math.random() + Math.random() + Math.random()
    return Math.round(mean + (sum - 2) * spread * 1.7)
  })

/** Response times: most requests are fast, and a few take very long. */
const skewed = (count: number): number[] =>
  Array.from({ length: count }, () => Math.round(80 + -Math.log(1 - Math.random()) * 90))

const SETS = {
  'Heights (cm)': () => bell(400, 172, 9),
  'Response times (ms)': () => skewed(400),
  'Two groups': () => [...bell(220, 40, 6), ...bell(180, 68, 7)],
} as const
type SetName = keyof typeof SETS

export const histogramDemo: Demo = {
  id: 'histogram',
  title: 'Histogram',
  description:
    'How the values of one measure are spread. The chart sorts the values into bins side by side, with their edges on round numbers, and draws one bar per bin, as tall as the number of values in it. bins asks for about that many bins, or gives the edges themselves; the data can also be bins that are already counted. Hovering a bar reads its range and its count.',
  mount(el, controls) {
    let set: SetName = 'Heights (cm)'
    const chart = new Chart(el, {
      type: histogram,
      data: SETS[set](),
      locale: 'en-US',
      aspectRatio: 2.4,
      title: 'Heights of 400 people',
    })

    controls.select('Data', Object.keys(SETS) as SetName[], set, (value) => {
      set = value
      chart.update({ data: SETS[set](), title: value })
    })
    controls.button('Random values', () => chart.setData(SETS[set]()))
    controls.select('Bins', ['auto', '5', '10', '20', '40'] as const, 'auto', (value) =>
      chart.update({ bins: value === 'auto' ? undefined : Number(value) }),
    )
    controls.range('Gap', { min: 0, max: 8, step: 1, value: 1 }, (gap) => chart.update({ gap }))
    controls.range('Radius', { min: 0, max: 8, step: 1, value: 0 }, (radius) =>
      chart.update({ radius }),
    )
    controls.select('Value labels', ['off', 'on'] as const, 'off', (value) =>
      chart.update({ valueLabels: value === 'on' }),
    )
  },
}
