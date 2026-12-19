import { climate } from '../../../docs/src/showcase/climate.ts'
import { fromShowcase, withSeries } from '../showcase.ts'

// The line of best fit over the series, in its color.
export default withSeries(
  fromShowcase(climate, 'Global temperature anomaly', {
    title: 'The world is warming',
    subtitle: 'Difference from the 1951–1980 mean, with the line of best fit',
    config: { sync: undefined },
  }),
  { trend: 'linear' },
)
