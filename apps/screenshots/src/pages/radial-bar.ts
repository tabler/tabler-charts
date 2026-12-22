import { radialBar } from '@tabler/charts'
import { C, definePage } from '../page.ts'

// A made-up shop: one bar per channel, all on one scale.
export default definePage({
  title: 'Orders by channel',
  subtitle: 'Last 30 days',
  width: 480,
  config: {
    type: radialBar,
    data: [
      { name: 'Email', value: 1680, color: C.blue },
      { name: 'Organic search', value: 1240, color: C.teal },
      { name: 'Social', value: 860, color: C.amber },
      { name: 'Referral', value: 410, color: C.coral },
    ],
    max: 2000,
    thickness: 16,
    gap: 6,
    cornerRadius: 8,
    aspectRatio: 1.15,
  },
})
