import { type BumpOptions, bump, Chart } from '@tabler/charts'
import type { Demo } from '../demo.ts'

const QUARTERS = ["Q1 '25", "Q2 '25", "Q3 '25", "Q4 '25", "Q1 '26", "Q2 '26"]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const GRAY = 'var(--tc-text-muted)'

type Set = Pick<BumpOptions, 'data' | 'ascending' | 'format'> & { title: string }

const SETS = {
  'Projects by stars': {
    title: 'Projects by stars per quarter',
    data: {
      labels: QUARTERS,
      series: [
        { name: 'Atlas', values: [96, 128, 171, 214, 236, 281] },
        { name: 'Beacon', values: [140, 152, 160, 188, 221, 243] },
        { name: 'Cairn', values: [118, 160, 182, 196, 248, 262] },
        { name: 'Drift', values: [74, 92, 144, 201, 209, 228] },
        { name: 'Ember', values: [101, 97, 120, 139, 215, 270] },
      ],
    },
  },
  'Regions by latency (lowest first)': {
    title: 'Regions by median latency, fastest first',
    ascending: true,
    format: (value: number) => `${value} ms`,
    data: {
      labels: MONTHS,
      series: [
        { name: 'Frankfurt', values: [42, 45, 39, 36, 35, 33] },
        { name: 'Virginia', values: [38, 41, 44, 47, 40, 38] },
        { name: 'Singapore', values: [61, 58, 41, 34, 37, 35] },
        { name: 'São Paulo', values: [72, 66, 63, 52, 49, 31] },
      ],
    },
  },
  'One in focus': {
    title: 'Atlas among six projects by weekly downloads',
    format: (value: number) => `${value}k`,
    data: {
      labels: MONTHS,
      series: [
        { name: 'Atlas', values: [12, 19, 31, 38, 52, 61], width: 3 },
        { name: 'Beacon', values: [44, 41, 45, 43, 40, 42], color: GRAY },
        { name: 'Cairn', values: [36, 42, 39, 45, 47, 49], color: GRAY },
        { name: 'Drift', values: [28, 30, 27, 33, 44, 41], color: GRAY },
        { name: 'Ember', values: [21, 17, 24, 22, 26, 30], color: GRAY },
        { name: 'Fjord', values: [15, 23, 20, 28, 24, 21], color: GRAY },
      ],
    },
  },
  'Plans that come and go': {
    title: 'Plans by revenue per quarter',
    format: (value: number) => `$${value}k`,
    data: {
      labels: QUARTERS,
      series: [
        { name: 'Starter', values: [48, 44, 37, 29, null, null] },
        { name: 'Team', values: [40, 52, 61, 66, 70, 74] },
        { name: 'Business', values: [31, 39, 58, 72, 78, 83] },
        { name: 'Enterprise', values: [null, null, 34, 69, 91, 118] },
      ],
    },
  },
} as const satisfies Record<string, Set>
type SetName = keyof typeof SETS

export const bumpDemo: Demo = {
  id: 'bump',
  title: 'Bump',
  description:
    'Who leads, who overtakes whom and when. The chart ranks the series by their values at each label and draws each one as a line through its ranks, the first at the top; ascending puts the lowest value first. Every line is named where it ends, in place of a legend. A series with no value at a label has no rank there, so lines can start late or stop early. How far apart the values are does not show: the tooltip and the table give them beside the ranks.',
  mount(el, controls) {
    let set: SetName = 'Projects by stars'
    const options = () => ({ ascending: false, format: undefined, ...SETS[set] })
    const chart = new Chart(el, {
      type: bump,
      ...options(),
      locale: 'en-US',
      aspectRatio: 2.4,
    })

    controls.select('Data', Object.keys(SETS) as SetName[], set, (value) => {
      set = value
      chart.update(options())
    })
    controls.select('Names', ['at the ends', 'in a legend'] as const, 'at the ends', (value) =>
      chart.update({ endLabels: value === 'at the ends' }),
    )
    controls.select('Points', ['all', 'last', 'none'] as const, 'all', (points) =>
      chart.update({ points }),
    )
    controls.range('Point radius', { min: 2, max: 8, step: 1, value: 4 }, (pointRadius) =>
      chart.update({ pointRadius }),
    )
    controls.select('Value labels', ['off', 'on'] as const, 'off', (value) =>
      chart.update({ valueLabels: value === 'on' && { points: 'all' } }),
    )
  },
}
