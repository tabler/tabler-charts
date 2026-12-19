import { health } from '../../../docs/src/showcase/health.ts'
import { fromShowcase, withSeries } from '../showcase.ts'

// The line of best fit through the points of a scatter series.
export default withSeries(
  fromShowcase(health, 'Health spending vs. life expectancy', {
    title: 'Health spending and life expectancy',
    subtitle: 'Spending per person against years lived, with the line of best fit',
    width: 720,
    config: { aspectRatio: 2.2 },
  }),
  { trend: 'linear' },
)
