import { line } from '@tabler/charts'
import { C, definePage, years } from '../page.ts'

// One series, dashed where the projection starts, and an annotation there.
const NOW = Date.UTC(2024, 0, 1)

export default definePage({
  title: 'World population',
  subtitle: 'Billions: estimates to 2024, then the UN medium projection to 2050',
  source: 'UN World Population Prospects 2024',
  config: {
    type: line,
    data: {
      labels: years([1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2024, 2030, 2040, 2050]),
      series: [
        {
          name: 'Population',
          values: [2.5, 3.0, 3.7, 4.4, 5.3, 6.1, 6.9, 7.8, 8.1, 8.5, 9.2, 9.7],
          color: C.blue,
          dashFrom: NOW,
        },
      ],
    },
    curve: 'monotone',
    legend: false,
    x: { type: 'time', utc: true },
    y: { zero: true, format: (v: number) => `${v}B` },
    annotations: [{ x: NOW, label: 'Projection', color: C.slate }],
    aspectRatio: 2,
  },
})
