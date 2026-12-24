import { Chart, type ScatterSeries, scatter } from '@tabler/charts'
import type { Demo } from '../demo.ts'

// Three series: the palette's first three slots stay distinguishable when every
// point can sit next to every other one (scatter plots compare all pairs).
const TEAMS = [
  { name: 'Design', speed: 30, quality: 70 },
  { name: 'Frontend', speed: 55, quality: 55 },
  { name: 'Backend', speed: 70, quality: 40 },
]

// Flags as images at the points: three stripes each, drawn here so the demo loads nothing.
const COUNTRIES: [name: string, colors: string, across?: boolean][] = [
  ['France', '002654 fff ed2939'],
  ['Italy', '008c45 f4f9ff cd212a'],
  ['Ireland', '169b62 fff ff883e'],
  ['Belgium', '000 fdda24 ef3340'],
  ['Romania', '002b7f fcd116 ce1126'],
  ['Germany', '000 dd0000 ffce00', true],
  ['Netherlands', 'ae1c28 fff 21468b', true],
  ['Austria', 'ed2939 fff ed2939', true],
  ['Hungary', 'ce2939 fff 477050', true],
  ['Bulgaria', 'fff 00966e d62612', true],
  ['Estonia', '0072ce 000 fff', true],
  ['Lithuania', 'fdb913 006a44 c1272d', true],
  ['Poland', 'fff dc143c', true],
  ['Ukraine', '0057b7 ffd700', true],
]

function flag(colors: string, across = false): string {
  const stripes = colors.split(' ')
  const rects = stripes.map((color, i) => {
    const at = (i * 100) / stripes.length
    const size = 100 / stripes.length
    const box = across
      ? `y="${at}%" width="100%" height="${size}%"`
      : `x="${at}%" width="${size}%" height="100%"`
    return `<rect ${box} fill="#${color}"/>`
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 18">${rects.join('')}<rect width="24" height="18" fill="none" stroke="#000" stroke-opacity=".2"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

type Points = 'dots' | 'bubbles' | 'flags'
let kind: Points = 'dots'

function randomSeries(): ScatterSeries[] {
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2
  if (kind === 'flags')
    return [
      {
        name: 'Countries',
        points: COUNTRIES.map(([name, colors, across]) => ({
          x: Math.round(50 + gauss() * 18),
          y: Math.round(50 + gauss() * 18),
          label: name,
          image: flag(colors, across),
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
