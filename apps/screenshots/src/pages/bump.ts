import { bump } from '@tabler/charts'
import { definePage } from '../page.ts'

export default definePage({
  title: 'Who leads the projects',
  subtitle: 'Rank by new stars per quarter',
  width: 760,
  config: {
    type: bump,
    data: {
      labels: ["Q1 '25", "Q2 '25", "Q3 '25", "Q4 '25", "Q1 '26", "Q2 '26"],
      series: [
        { name: 'Atlas', values: [96, 128, 171, 214, 236, 281] },
        { name: 'Beacon', values: [140, 152, 160, 188, 221, 243] },
        { name: 'Cairn', values: [118, 160, 182, 196, 248, 262] },
        { name: 'Drift', values: [74, 92, 144, 201, 209, 228] },
        { name: 'Ember', values: [101, 97, 120, 139, 215, 270] },
      ],
    },
    aspectRatio: 2,
  },
})
