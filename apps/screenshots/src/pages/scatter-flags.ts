import { scatter } from '@tabler/charts'
import { definePage } from '../page.ts'

// Made-up scores of support teams by country: each point is the country's
// flag, a striped picture built here so the page loads nothing.
const COUNTRIES: [name: string, x: number, y: number, colors: string, across?: boolean][] = [
  ['France', 71, 78, '002654 fff ed2939'],
  ['Italy', 33, 69, '008c45 f4f9ff cd212a'],
  ['Ireland', 86, 61, '169b62 fff ff883e'],
  ['Belgium', 58, 41, '000 fdda24 ef3340'],
  ['Romania', 22, 30, '002b7f fcd116 ce1126'],
  ['Germany', 79, 88, '000 dd0000 ffce00', true],
  ['Netherlands', 63, 64, 'ae1c28 fff 21468b', true],
  ['Austria', 44, 85, 'ed2939 fff ed2939', true],
  ['Hungary', 37, 44, 'ce2939 fff 477050', true],
  ['Bulgaria', 14, 63, 'fff 00966e d62612', true],
  ['Estonia', 91, 36, '0072ce 000 fff', true],
  ['Lithuania', 74, 22, 'fdb913 006a44 c1272d', true],
  ['Poland', 55, 90, 'fff dc143c', true],
  ['Ukraine', 28, 14, '0057b7 ffd700', true],
]

function flag(colors: string, across = false): string {
  const stripes = colors.split(' ')
  const size = 100 / stripes.length
  const rects = stripes.map((color, i) => {
    const box = across
      ? `y="${i * size}%" width="100%" height="${size}%"`
      : `x="${i * size}%" width="${size}%" height="100%"`
    return `<rect ${box} fill="#${color}"/>`
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 18">${rects.join('')}<rect width="24" height="18" fill="none" stroke="#000" stroke-opacity=".2"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export default definePage({
  title: 'Support teams by country',
  subtitle: 'Speed of the first answer against the quality score, both out of 100',
  width: 720,
  config: {
    type: scatter,
    data: {
      series: [
        {
          name: 'Countries',
          points: COUNTRIES.map(([label, x, y, colors, across]) => ({
            x,
            y,
            label,
            image: flag(colors, across),
          })),
        },
      ],
    },
    imageSize: 28,
    pointLabels: true,
    quadrants: {
      x: 50,
      y: 50,
      labels: { left: 'Slower', right: 'Faster', top: 'Better', bottom: 'Worse' },
    },
    x: { min: 0, max: 100 },
    y: { min: 0, max: 100 },
    legend: false,
    aspectRatio: 1.6,
  },
})
