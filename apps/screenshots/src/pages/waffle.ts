import { waffle } from '@tabler/charts'
import { C, definePage } from '../page.ts'

export default definePage({
  title: 'Sessions by browser',
  subtitle: 'Each square is one percent of the sessions this month',
  width: 440,
  config: {
    type: waffle,
    data: [
      { name: 'Chrome', value: 58, color: C.blue },
      { name: 'Safari', value: 24, color: C.coral },
      { name: 'Firefox', value: 9, color: C.green },
      { name: 'Edge', value: 6, color: C.violet },
      { name: 'Other', value: 3, color: C.slate },
    ],
    format: (v: number) => `${v}%`,
    gap: 4,
    radius: 4,
    aspectRatio: 1,
  },
})
