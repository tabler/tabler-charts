import { Chart, type ScatterSeries, scatter } from '@tabler/charts'
import type { Demo } from '../demo.ts'
import { FLAGS } from '../flags/index.ts'

// Three series: the palette's first three slots stay distinguishable when every
// point can sit next to every other one (scatter plots compare all pairs).
const TEAMS = [
  { name: 'Design', speed: 30, quality: 70 },
  { name: 'Frontend', speed: 55, quality: 55 },
  { name: 'Backend', speed: 70, quality: 40 },
]

type Points = 'dots' | 'bubbles' | 'flags'
let kind: Points = 'dots'

function randomSeries(): ScatterSeries[] {
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2
  if (kind === 'flags')
    return [
      {
        name: 'Countries',
        // Flags as images at the points, with the countries' names beside them.
        points: Object.entries(FLAGS).map(([name, image]) => ({
          x: Math.round(50 + gauss() * 18),
          y: Math.round(50 + gauss() * 18),
          label: name,
          image,
        })),
      },
    ]
  return TEAMS.map((team) => ({
    name: team.name,
    points: Array.from({ length: 24 }, (_, i) => ({
      x: Math.round(team.speed + gauss() * 12),
      y: Math.round(team.quality + gauss() * 12),
      label: `${team.name} #${i + 1}`,
      ...(kind === 'bubbles' ? { size: Math.round(1 + Math.random() * 40) } : {}),
    })),
  }))
}

export const scatterDemo: Demo = {
  id: 'scatter',
  title: 'Scatter & bubble',
  description:
    'Two value axes, nearest-point hit testing in 2D (binary search on x), a halo on the hovered point and area-proportional bubbles. Points can be images, such as flags, with their names beside them (pointLabels), and the plot can be split in four (quadrants). Arrow keys walk the points left to right.',
  mount(el, controls) {
    const chart = new Chart(el, {
      type: scatter,
      data: { series: randomSeries() },
      x: { format: { maximumFractionDigits: 0 } },
      locale: 'en-US',
      aspectRatio: 2.2,
      title: 'Tickets: speed vs quality',
    })

    controls.button('Shuffle data', () => chart.setData({ series: randomSeries() }))
    controls.select('Points', ['dots', 'bubbles', 'flags'] as const, 'dots', (value) => {
      kind = value
      chart.update({ data: { series: randomSeries() }, pointLabels: kind === 'flags' })
    })
    controls.select('Quadrants', ['off', 'on'] as const, 'off', (value) =>
      chart.update({
        quadrants: value === 'on' && {
          x: 50,
          y: 50,
          labels: { left: '← slower', right: 'faster →', top: '↑ better', bottom: 'worse ↓' },
        },
      }),
    )
    controls.select('Grid', ['horizontal', 'both'] as const, 'horizontal', (value) =>
      chart.update({ x: { format: { maximumFractionDigits: 0 }, grid: value === 'both' } }),
    )
  },
}
