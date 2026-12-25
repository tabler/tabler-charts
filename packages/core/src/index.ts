/**
 * `@tabler/charts`: everything from `@tabler/charts/core`, with a `Chart`
 * that installs the built-in plugins (tooltip, legend, keyboard, …) and
 * every optional feature registered (time and log axes, decimation,
 * annotations, pattern fills, value labels, end labels, slice labels, point shapes, trend lines). The exceptions
 * are the `download` menu's saver and zoom: `import '@tabler/charts/export'`
 * and `import '@tabler/charts/zoom'` add them, so charts that never offer a
 * download or a zoom do not carry their code.
 */

import { annotationHead, annotationLayers, annotationValues } from './charts/annotations.ts'
import { dateLabels } from './charts/dates.ts'
import { endLabels } from './charts/end-labels.ts'
import { iconMark, iconRoom, iconsOf } from './charts/icons.ts'
import { logDomain, logTicks } from './charts/log-axis.ts'
import { patternFills } from './charts/patterns.ts'
import { markerClip, markerPath } from './charts/point-shapes.ts'
import { belowColor, seriesLines } from './charts/series-lines.ts'
import { sliceLabels } from './charts/slice-labels.ts'
import { timeAxis } from './charts/time-axis.ts'
import {
  resolveTrends,
  scatterTrends,
  trendColumns,
  trendHits,
  trendLines,
} from './charts/trend.ts'
import { labelsStep } from './charts/value-labels.ts'
import { addPost, register } from './features.ts'
import { hydrate } from './render/hydrate.ts'
import { morph } from './render/morph.ts'
import { log } from './scales/log.ts'
import { time, timePointScale } from './scales/time.ts'
import { lttb, lttbIndices } from './shapes/decimate.ts'

// Registered here, in the entry itself, so no bundler can shake it away.
register({
  time: { scale: time, points: timePointScale, axis: timeAxis },
  dates: dateLabels,
  log: { scale: log, domain: logDomain, ticks: logTicks },
  decimate: lttbIndices,
  line: { seriesLines, belowColor },
  annotations: { layers: annotationLayers, values: annotationValues, head: annotationHead },
  'end-labels': endLabels,
  'slice-labels': sliceLabels,
  icons: { mark: iconMark, room: iconRoom, of: iconsOf },
  patterns: patternFills,
  'point-shapes': markerPath,
  swatch: markerClip,
  trend: {
    resolve: resolveTrends,
    lines: trendLines,
    scatter: scatterTrends,
    read: trendHits,
    columns: trendColumns,
  },
  hydrate,
  morph,
})

// The step that finishes the content: value labels over the marks.
addPost(labelsStep)

export { Chart } from './chart-default.ts'
export { types } from './chart-types.ts'
export { average, linearRegression, median, movingAverage } from './charts/trend.ts'
export * from './core.ts'
export type {
  CSVOptions,
  DownloadOptions,
  ExportOptions,
  ExportTarget,
  ImageOptions,
} from './export-chart.ts'
export { downloadChart, exportCSV, exportImage, exportSVG } from './export-chart.ts'
export type { LogScaleOptions } from './scales/log.ts'
export type { TimeScale, TimeScaleOptions, TimeValue } from './scales/time.ts'
export { log, lttb, lttbIndices, time, timePointScale }
