import { radar } from '@tabler/charts'
import { C, definePage } from '../page.ts'

export default definePage({
  title: 'Attributes',
  subtitle: 'How AI assistants rate a product against its competitors, 0 to 100',
  width: 560,
  config: {
    type: radar,
    data: {
      labels: ['Ease of use', 'Mobile app', 'Shift swaps', 'Pricing', 'Support', 'Integrations'],
      series: [
        { name: 'Aplano', values: [88, 80, 76, 60, 72, 52], color: C.blue },
        {
          name: 'Competitors’ average',
          values: [62, 58, 49, 55, 53, 60],
          color: C.slate,
          dash: 4,
          fill: false,
          points: false,
        },
      ],
    },
    r: { min: 0, max: 100, show: false, ticks: 4 },
    points: true,
    aspectRatio: 1.3,
  },
  style: { '--tc-radar-ring-fill': 'color-mix(in srgb, var(--c-blue) 3%, transparent)' },
})
