import { science } from '../../../docs/src/showcase/science.ts'
import { fromShowcase, withSeries } from '../showcase.ts'

// A moving average over bars: it starts at the first year with five behind it.
export default withSeries(
  fromShowcase(science, 'Orbital launch attempts', {
    title: 'Orbital launch attempts',
    subtitle: 'Rockets launched toward orbit per year, with the five-year average',
    config: { radius: 3 },
  }),
  { trend: { type: 'movingAverage', window: 5, name: '5-year average', width: 2 } },
)
