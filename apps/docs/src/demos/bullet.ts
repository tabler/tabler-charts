import { type BulletBar, bullet, Chart } from '@tabler/charts'
import type { Demo } from '../demo.ts'

/** How AI assistants rate a product, against the average of its competitors. */
const SCORES: BulletBar[] = [
  { name: 'Ease of use', value: 88, target: 62 },
  { name: 'Integrations', value: 52, target: 60 },
  { name: 'Support', value: 72, target: 53 },
  { name: 'Shift swaps', value: 76, target: 49 },
]

const shuffled = (count: number): BulletBar[] =>
  SCORES.slice(0, count).map((bar) => ({
    ...bar,
    value: Math.round(30 + Math.random() * 70),
    target: Math.round(30 + Math.random() * 50),
  }))

let count = 4

export const bulletDemo: Demo = {
  id: 'bullet',
  title: 'Bullet chart',
  description:
    'A measure as a bar on its track, with a line across it for what it is compared with: a goal, last year or the average. One bar is a strip for a table cell or a stat tile; several stack one under another, each against its own max. Hovering a bar shows its value and its target, and the values glide to new data.',
  mount(el, controls) {
    const chart = new Chart(el, {
      type: bullet,
      data: SCORES,
      targetName: 'Competitors’ average',
      locale: 'en-US',
      title: 'Scores out of 100',
    })

    controls.button('Random values', () => chart.setData(shuffled(count)))
    controls.select('Bars', ['1', '2', '4'] as const, '4', (value) => {
      count = Number(value)
      chart.setData(shuffled(count))
    })
    controls.range('Thickness', { min: 4, max: 20, step: 2, value: 8 }, (thickness) =>
      chart.update({ thickness }),
    )
  },
}
