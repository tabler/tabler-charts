import { type BoxplotGroup, boxplot, Chart } from '@tabler/charts'
import type { Demo } from '../demo.ts'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Response times of a day in ms: most near the usual, a few slow requests far out. */
const day = (usual: number): number[] =>
  Array.from({ length: 60 }, () => {
    const noise = (Math.random() + Math.random() + Math.random() - 1.5) * usual * 0.5
    const slow = Math.random() < 0.05 ? usual * (1 + Math.random() * 1.5) : 0
    return Math.max(20, Math.round(usual + noise + slow))
  })

/** A week of response times: slower on weekdays, when there is more traffic. */
const week = (): BoxplotGroup[] =>
  DAYS.map((name, d) => ({ name, values: day(d < 5 ? 180 + d * 15 : 120) }))

export const boxplotDemo: Demo = {
  id: 'boxplot',
  title: 'Box plot',
  description:
    'How the values of each group are spread. A box from the first to the third quartile with a line at the median, whiskers to the last value within 1.5 boxes of it, and dots for the values past them (or whiskers to the lowest and the highest value). Give the values of each group and the chart works the box out, or give its five numbers. One color, --tc-boxplot-color; hovering a box shows its five numbers.',
  mount(el, controls) {
    const chart = new Chart(el, {
      type: boxplot,
      data: week(),
      y: { format: { suffix: ' ms' } },
      locale: 'en-US',
      aspectRatio: 2.4,
      title: 'Response times by weekday',
    })

    controls.button('Random values', () => chart.setData(week()))
    controls.select('Whiskers', ['tukey', 'minmax'] as const, 'tukey', (whiskers) =>
      chart.update({ whiskers }),
    )
    controls.color('Color', '#066fd1', (value) => el.style.setProperty('--tc-boxplot-color', value))
    controls.range('Width', { min: 8, max: 80, step: 4, value: 40 }, (maxBoxWidth) =>
      chart.update({ maxBoxWidth }),
    )
  },
}
