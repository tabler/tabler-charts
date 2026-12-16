import { donut } from '@tabler/charts'
import { definePage } from '../page.ts'

// Made-up orders: the total in the middle counts up as the ring comes in.
export default definePage({
  title: 'Orders by channel',
  subtitle: 'This month, all channels together in the middle',
  width: 560,
  config: {
    type: donut,
    data: [
      { name: 'Online', value: 5240 },
      { name: 'In store', value: 3110 },
      { name: 'Phone', value: 1270 },
    ],
    center: { label: 'orders' },
    gap: 3,
    cornerRadius: 6,
    aspectRatio: 1.7,
  },
  gif: { to: 620, hold: 2000 },
})
