import { tableContent } from '../a11y.ts'
import { type ChartConfig, chartModel } from '../chart.ts'
import { getNumberFormat } from '../format.ts'
import { cancelIdle, scheduleIdle } from '../idle.ts'
import type { ChartPlugin } from '../plugin.ts'
import { render } from '../render/dom.ts'
import type { VNode } from '../vnode.ts'

const DEFAULT_MAX_ROWS = 1000

/** Whether the table is on the page for everyone, not for screen readers alone. */
export const tableVisible = ({ table }: ChartConfig<object>): boolean =>
  table === 'visible' || (typeof table === 'object' && table.visible === true)

/** The table of a chart; `undefined` without one. */
export function tableMarkup(
  config: ChartConfig<object>,
  hidden: ReadonlySet<string>,
  rtl: boolean,
): VNode | undefined {
  const option = config.table ?? true
  if (option === false) return
  const maxRows = typeof option === 'object' && option.maxRows ? option.maxRows : DEFAULT_MAX_ROWS
  const table = config.type.table?.(
    chartModel(config),
    { locale: config.locale, hidden, rtl },
    maxRows,
  )
  if (!table) return
  // Huge tables help nobody and cost real time to build; keep the first rows.
  let caption = config.title
  const total = table.total ?? table.rows.length
  const rows =
    table.rows.length > maxRows
      ? { columns: table.columns, rows: table.rows.slice(0, maxRows) }
      : table
  if (total > rows.rows.length) {
    const n = getNumberFormat(config.locale)
    const note = `${n.format(rows.rows.length)} of ${n.format(total)} rows`
    caption = caption ? `${caption} (${note})` : note
  }
  return tableContent(rows, caption)
}

/**
 * The chart data as an HTML table next to the SVG: visually hidden for
 * screen readers by default, visible with `table: 'visible'`.
 */
export function dataTable(): ChartPlugin {
  return {
    name: 'table',
    install(chart) {
      const host = chart.element
      // Take over a server-rendered table instead of adding a second one.
      let el = host.querySelector<HTMLElement>(':scope > .tc-table-wrap') ?? undefined
      let adopt = el?.firstElementChild ?? null

      /** The table option of the last table, to tell its changes from new data. */
      let shown: unknown
      const key = {}

      const remove = () => {
        cancelIdle(key)
        if (!el) return
        render(el, null)
        el.remove()
        el = undefined
      }

      const update = (config: ChartConfig<object>, hidden: ReadonlySet<string>) => {
        const table =
          typeof document !== 'undefined' ? tableMarkup(config, hidden, chart.rtl) : undefined
        if (!table) {
          remove()
          return
        }
        if (!el) el = host.ownerDocument.createElement('div')
        el.className = tableVisible(config) ? 'tc-table-wrap' : 'tc-table-wrap tc-sr-only'
        render(el, table, adopt)
        adopt = null
        const svg = host.querySelector(':scope > svg.tc-chart')
        // After a legend below or beside (after) the chart.
        const after = host.querySelector(':scope > svg.tc-chart + .tc-legend') ?? svg
        if (after && after.nextElementSibling !== el) after.after(el)
        else if (!el.isConnected) host.appendChild(el)
      }

      return {
        afterRender({ config, hidden, changed }) {
          // Resizing changes nothing in the table.
          if (!changed && el?.isConnected) return
          const option = config.table ?? true
          const same = shown === option
          shown = option
          // A hidden table only serves screen readers: rebuilding thousands of
          // cells for new data can wait until the browser is idle instead of
          // delaying the frame that animates the chart. The first table, visible
          // ones and changes of the table option itself are built right away.
          if (same && el?.isConnected && el.classList.contains('tc-sr-only')) {
            scheduleIdle(key, () => update(config, hidden))
          } else {
            cancelIdle(key)
            update(config, hidden)
          }
        },
        destroy: remove,
      }
    },
  }
}
