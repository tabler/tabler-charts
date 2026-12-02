import { donut } from '@tabler/charts'
import { definePage } from '../page.ts'

export default definePage({
  title: 'Traffic sources',
  subtitle: 'Visits by channel: every slice shows its share',
  width: 560,
  config: {
    type: donut,
    data: [
      { name: 'Search', value: 42 },
      { name: 'Direct', value: 27 },
      { name: 'Social', value: 16 },
      { name: 'Email', value: 9 },
      { name: 'Other', value: 6 },
    ],
    valueLabels: true,
    aspectRatio: 1.7,
  },
})
