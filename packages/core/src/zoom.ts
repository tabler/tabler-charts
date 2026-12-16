/**
 * Standalone entry: `import '@tabler/charts/zoom'` enables `view` (a range
 * of categories), `zoom: true` and `brush: true` in line, area, bar and
 * candlestick charts.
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
import type { ChartPlugin } from './plugin.ts'
import { installBrush } from './plugins/brush.ts'
import { followRange } from './plugins/range.ts'
import { installZoom } from './plugins/zoom.ts'

/** The zoom and the brush of a chart, as one plugin. */
const install: ChartPlugin['install'] = (chart) => {
  const parts = [installZoom(chart), installBrush(chart)]
  return {
    beforeRender: () => followRange(chart),
    margin: () => parts[1]?.margin?.(),
    svgAttrs: (config) => parts[0]?.svgAttrs?.(config) ?? parts[1]?.svgAttrs?.(config),
    afterRender(state) {
      for (const part of parts) part.afterRender?.(state)
    },
    destroy() {
      for (const part of parts) part.destroy?.()
    },
  }
}

register({ zoom: { window: viewWindow, install } })

export type { ViewWindow, Zoomable, ZoomOptions } from './charts/view.ts'
export { viewRange } from './charts/view.ts'
export { installBrush, installZoom, viewWindow }
