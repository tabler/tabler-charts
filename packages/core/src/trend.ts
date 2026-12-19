/**
 * Standalone entry: `import '@tabler/charts/trend'` enables `series.trend`
 * (trend lines: the line of best fit, a moving average, the average or the
 * median) on the core, and gives the functions that work them out.
 */
import {
  resolveTrends,
  scatterTrends,
  trendColumns,
  trendHits,
  trendLines,
} from './charts/trend.ts'
import { register } from './features.ts'

register({
  trend: {
    resolve: resolveTrends,
    lines: trendLines,
    scatter: scatterTrends,
    read: trendHits,
    columns: trendColumns,
  },
})

export type {
  Regression,
  ScatterTrendInput,
  TrendInput,
  TrendOptions,
  TrendType,
} from './charts/trend.ts'
export { average, linearRegression, median, movingAverage } from './charts/trend.ts'
