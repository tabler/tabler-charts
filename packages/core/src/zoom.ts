/**
 * Standalone entry: `import '@tabler/charts/zoom'` enables `view` (a range
 * of categories) and `zoom: true` in line, area, bar and candlestick charts.
 * The default `Chart` then needs nothing else; on the core, add the plugin:
 *
 * ```ts
 * import { Chart, zoom } from '@tabler/charts/core'
 * import '@tabler/charts/zoom'
 * new Chart(el, { type: line, data, zoom: true, plugins: [zoom()] })
 * ```
 */
import { viewWindow } from './charts/view.ts'
import { register } from './features.ts'
import { installZoom } from './plugins/zoom.ts'

register({ zoom: { window: viewWindow, install: installZoom } })

export type { ViewWindow, Zoomable, ZoomOptions } from './charts/view.ts'
export { viewRange } from './charts/view.ts'
export { installZoom, viewWindow }
