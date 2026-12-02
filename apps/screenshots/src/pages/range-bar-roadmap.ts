import { rangeBar } from '@tabler/charts'
import { C, definePage } from '../page.ts'

// A made-up release plan: one row per phase, each from its start to its end.
export default definePage({
  title: 'Mobile app, release roadmap',
  subtitle: 'First half of 2026: five phases, and where the team stands today',
  config: {
    type: rangeBar,
    data: [
      { name: 'Research', from: '2026-01-05', to: '2026-02-10' },
      { name: 'Design', from: '2026-02-01', to: '2026-03-15' },
      { name: 'Development', from: '2026-03-01', to: '2026-05-20' },
      { name: 'Testing', from: '2026-05-01', to: '2026-06-10' },
      { name: 'Launch', from: '2026-06-10', to: '2026-06-24', color: C.teal },
    ],
    x: { type: 'time', utc: true },
    annotations: [{ x: '2026-04-08', label: 'Today', color: C.coral }],
    aspectRatio: 2,
  },
})
