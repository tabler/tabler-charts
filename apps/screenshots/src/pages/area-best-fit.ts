import { climate } from '../../../docs/src/showcase/climate.ts'
import { fromShowcase, withSeries } from '../showcase.ts'

// On a time axis the fit follows the dates: 2012 stands between 2010 and 2015.
export default withSeries(
  fromShowcase(climate, 'Arctic sea ice minimum', {
    title: 'Arctic sea ice is shrinking',
    subtitle: 'September extent, with the line of best fit',
  }),
  { trend: { type: 'linear', width: 2 } },
)
