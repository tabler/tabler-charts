import { scatter } from '@tabler/charts'
import { FLAGS } from '../../../docs/src/flags/index.ts'
import { definePage } from '../page.ts'

// Made-up scores of support teams by country: each point is the country's flag.
const COUNTRIES: [name: string, x: number, y: number][] = [
  ['France', 71, 78],
  ['Brazil', 33, 69],
  ['Canada', 86, 61],
  ['India', 58, 41],
  ['South Africa', 22, 30],
  ['Germany', 79, 88],
  ['Japan', 63, 64],
  ['Sweden', 44, 85],
  ['Australia', 37, 44],
  ['United Kingdom', 16, 63],
  ['South Korea', 90, 36],
  ['United States', 74, 22],
  ['Poland', 55, 90],
  ['Switzerland', 28, 14],
]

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
          points: COUNTRIES.map(([label, x, y]) => ({ x, y, label, image: FLAGS[label] })),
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
