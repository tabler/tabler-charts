import { treemap } from '@tabler/charts'
import { definePage } from '../page.ts'

export default definePage({
  title: 'The fifteen largest economies',
  subtitle: 'Nominal GDP, shaded by its size',
  source: 'IMF World Economic Outlook, 2023',
  width: 800,
  config: {
    type: treemap,
    data: (
      [
        ['United States', 27.4],
        ['China', 17.8],
        ['Germany', 4.5],
        ['Japan', 4.2],
        ['India', 3.6],
        ['UK', 3.4],
        ['France', 3.0],
        ['Italy', 2.3],
        ['Brazil', 2.2],
        ['Canada', 2.1],
        ['Russia', 2.0],
        ['Mexico', 1.8],
        ['S. Korea', 1.7],
        ['Australia', 1.7],
        ['Spain', 1.6],
      ] as const
    ).map(([name, trillions]) => ({ name, value: trillions * 1e12 })),
    colorBy: 'value',
    format: { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 },
    gap: 3,
    radius: 4,
    aspectRatio: 1.9,
  },
})
