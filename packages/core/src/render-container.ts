import {
  type ChartConfig,
  cleanData,
  fluidSize,
  renderChart,
  resolveLegend,
  resolveSize,
  type Size,
} from './chart.ts'
import { swatchShape } from './features.ts'
import { defaultHidden, legendContent } from './legend.ts'
import { LEGEND } from './plugins/container.ts'
import { besideChart, followsChart, legendSide } from './plugins/legend.ts'
import { tableMarkup, tableVisible } from './plugins/table.ts'
import { renderToString } from './render/string.ts'
import { h, type VNode } from './vnode.ts'

/** What goes into the element of a chart, and onto it. */
export interface ContainerMarkup {
  /** The content of the element: the legend, the chart and a visible table. */
  html: string
  /** Attributes the element itself needs (for a legend beside the chart). */
  attributes: Record<string, string>
}

/**
 * Render what a chart puts in its element to a string, e.g. on the server:
 * the legend, the `<svg>` and a visible table, where `new Chart()` puts them,
 * so little moves on the page when it takes the markup over. A table for
 * screen readers is left to the browser: it takes no space and can be long.
 *
 * The server does not know the width of the element, so the chart scales to it
 * until the browser lays it out, in a box as high as the chart will be. Pass the size of the element as `measured` when you know it.
 *
 * ```ts
 * const { html, attributes } = renderContainer({ type: line, data, id: 'sales', locale: 'en-US' })
 * ```
 */
export function renderContainer<O extends object>(
  config: ChartConfig<O>,
  measured?: Partial<Size>,
): ContainerMarkup {
  const cfg = cleanData(config) as ChartConfig<object>
  const legend = resolveLegend(cfg)
  const hidden = defaultHidden(legend.items)
  // The page is taken to read like the chart, as it does with `rtl: true` in practice.
  const rtl = cfg.rtl === true
  const size = resolveSize(cfg, measured)
  const fluid = fluidSize(cfg, size)
  const attributes: Record<string, string> = {}
  const parts: VNode[] = []

  // Whether a legend fits beside the chart is measured in the browser: below until then.
  const position = legendSide(legend.position, rtl, () => false)
  const after = followsChart(position, rtl)
  const beside = besideChart(position)
  if (legend.show && beside) attributes[LEGEND] = after ? 'end' : 'start'
  if (legend.show && !beside && withinHeight(cfg)) {
    // As high as a legend of one row in style.css; more rows only the browser can count.
    size.height = Math.max(0, size.height - Math.ceil((cfg.fontSize ?? 12) * 1.4 + 4) - 8)
  }

  const { svg } = renderChart(cfg, size)
  parts.push(fluid ? { ...svg, attrs: { ...svg.attrs, 'data-fluid': fluid } } : svg)
  if (legend.show) {
    const el = h(
      'div',
      { class: 'tc-legend', dir: rtl ? 'rtl' : undefined, 'data-position': position },
      legendContent(legend.items, hidden, swatchShape(cfg)),
    )
    if (after) parts.push(el)
    else parts.unshift(el)
  }
  const table = tableVisible(cfg) && tableMarkup(cfg, hidden, rtl)
  if (table) parts.push(h('div', { class: 'tc-table-wrap' }, table))

  return { html: parts.map((part) => renderToString(part)).join(''), attributes }
}

/** Whether a height in pixels covers the legend. */
const withinHeight = ({ height, legend }: ChartConfig<object>): boolean =>
  Number.isFinite(height) && typeof legend === 'object' && legend.withinHeight === true
