import { Chart, type WaffleItem, waffle } from '@tabler/charts'
import type { Demo } from '../demo.ts'

/** Sessions by browser, in percent. */
const BROWSERS: WaffleItem[] = [
  { name: 'Chrome', value: 58 },
  { name: 'Safari', value: 24 },
  { name: 'Firefox', value: 9 },
  { name: 'Edge', value: 6 },
  { name: 'Other', value: 3 },
]

/** Trials of one quarter by how they ended. */
const TRIALS: WaffleItem[] = [
  { name: 'Paid', value: 284 },
  { name: 'Extended', value: 172 },
  { name: 'Lapsed', value: 524, color: 'var(--tc-text-muted)' },
]

const SETS = {
  Browsers: {
    data: BROWSERS,
    total: undefined,
    unit: undefined,
    format: (value: number) => `${value}%`,
    title: 'Sessions by browser',
  },
  'One share of a hundred': {
    data: [{ name: 'Became paid', value: 444 }],
    total: 1200,
    unit: undefined,
    format: undefined,
    title: 'Trials that became paid, out of 1,200',
  },
  'A cell for every ten': {
    data: TRIALS,
    total: undefined,
    unit: 10,
    format: undefined,
    title: 'Trials by how they ended, a cell for every ten',
  },
}
type SetName = keyof typeof SETS

export const waffleDemo: Demo = {
  id: 'waffle',
  title: 'Waffle',
  description:
    'Parts of a whole as cells to count: a hundred of them, one for each percent, filled row by row from the foot. Rounding always fills the grid, with the cells left over going to the largest fractions. A total larger than the sum leaves empty cells, and unit makes a cell stand for so many instead of a percent. Hovering a cell reads its part, and the legend toggles parts.',
  mount(el, controls) {
    const chart = new Chart(el, {
      type: waffle,
      ...SETS.Browsers,
      locale: 'en-US',
      aspectRatio: 2,
    })

    controls.select('Data', Object.keys(SETS) as SetName[], 'Browsers', (value) =>
      chart.update(SETS[value]),
    )
    controls.button('Random values', () =>
      chart.setData(
        (chart.config.data as WaffleItem[]).map((item) => ({
          ...item,
          value: Math.round(5 + Math.random() * 300),
        })),
      ),
    )
    controls.select('Columns', ['5', '10', '20', '25'] as const, '10', (value) =>
      chart.update({ columns: Number(value) }),
    )
    controls.select('Rows', ['auto', '4', '5', '20'] as const, 'auto', (value) =>
      chart.update({ rows: value === 'auto' ? undefined : Number(value) }),
    )
    controls.range('Gap', { min: 0, max: 10, step: 1, value: 3 }, (gap) => chart.update({ gap }))
    controls.range('Radius', { min: 0, max: 16, step: 1, value: 2 }, (radius) =>
      chart.update({ radius }),
    )
  },
}
