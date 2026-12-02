import { C } from '../page.ts'
import page from './line-target.ts'

// The same chart with styled annotations: a solid target line, a dotted event
// line, and labels on a background where they cross the series.
export default {
  ...page,
  subtitle: 'Consumer prices, change on the year before, against the Fed’s target',
  config: {
    ...page.config,
    annotations: [
      {
        y: 2,
        label: '2% target',
        position: 'start',
        color: C.teal,
        dash: 0,
        labelBackground: true,
      },
      { x: '2008', label: 'Financial crisis', color: C.slate, dash: '2 4', labelBackground: true },
      {
        x: '2020',
        label: 'Pandemic',
        position: 'start',
        color: C.slate,
        dash: '2 4',
        labelBackground: true,
      },
    ],
  },
}
