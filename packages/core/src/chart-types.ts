import type { ChartType } from './chart.ts'
import { area } from './charts/area.ts'
import { bar } from './charts/bar.ts'
import { boxplot } from './charts/boxplot.ts'
import { bullet } from './charts/bullet.ts'
import { bump } from './charts/bump.ts'
import { calendar } from './charts/calendar.ts'
import { candlestick } from './charts/candlestick.ts'
import { funnel } from './charts/funnel.ts'
import { gauge } from './charts/gauge.ts'
import { heatmap } from './charts/heatmap.ts'
import { histogram } from './charts/histogram.ts'
import { line } from './charts/line.ts'
import { map } from './charts/map.ts'
import { parliament } from './charts/parliament.ts'
import { percentageBar } from './charts/percentage-bar.ts'
import { donut, pie } from './charts/pie.ts'
import { radar } from './charts/radar.ts'
import { radialBar } from './charts/radial-bar.ts'
import { rangeBar } from './charts/range-bar.ts'
import { sankey } from './charts/sankey.ts'
import { scatter } from './charts/scatter.ts'
import { slope } from './charts/slope.ts'
import { sparkline } from './charts/sparkline.ts'
import { treemap } from './charts/treemap.ts'
import { waffle } from './charts/waffle.ts'
import { waterfall } from './charts/waterfall.ts'

/**
 * Every built-in chart type by its name, for charts declared in markup
 * (`<tabler-chart type="line">`, `data-tc-chart="line"`). Importing it
 * brings every type along: code that knows its types imports them directly.
 */
export const types: Readonly<Record<string, ChartType<never>>> = {
  line,
  area,
  bar,
  pie,
  donut,
  scatter,
  sparkline,
  gauge,
  heatmap,
  calendar,
  map,
  candlestick,
  boxplot,
  radar,
  sankey,
  parliament,
  treemap,
  'percentage-bar': percentageBar,
  funnel,
  'range-bar': rangeBar,
  bullet,
  waterfall,
  'radial-bar': radialBar,
  histogram,
  waffle,
  bump,
  slope,
} as Record<string, ChartType<never>>
