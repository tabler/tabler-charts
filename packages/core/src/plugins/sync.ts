import type { Hit } from '../interaction.ts'
import type { ChartPlugin } from '../plugin.ts'
import { chartGroups } from './groups.ts'

const groups = /* @__PURE__ */ chartGroups()

/** Set while a highlight is passed on, so the charts it reaches do not pass it on again. */
let passing = false

/**
 * Shared hover across charts: charts with the same `sync` group highlight
 * the category under the pointer in any of them (with its crosshair and
 * tooltip), matched by label (by time between time axes), and clear together
 * when it leaves. Keyboard highlights stay in their own chart.
 */
export function sync(): ChartPlugin {
  return {
    name: 'sync',
    install(chart) {
      const group = groups(chart)
      /** Whether the others show the highlight of this chart: only then it clears theirs. */
      let leads = false
      const pass = (hit?: Hit) => {
        leads = !!hit
        passing = true
        try {
          for (const other of group.charts()) {
            if (other === chart) continue
            // (A chart without the category shows it once it has it.)
            if (!hit) other.clearHighlight()
            else {
              // Between two time axes the time counts, not how it is written.
              const { label, time } = hit
              const timed = time !== undefined && other.interaction?.hitIndex(0)?.time !== undefined
              other.highlightLabel(timed ? new Date(time) : label)
            }
          }
        } finally {
          passing = false
        }
      }
      const off = chart.on('hover', ({ hit }) => {
        // Another chart leads now.
        if (passing) leads = false
        // Only the pointer leads, not the keyboard.
        else if (hit && chart.highlightSource === 'pointer') pass(hit)
        else if (leads) pass()
      })
      /** The group of the current config. */
      let name: string | undefined
      const join = () => {
        if (chart.config.sync === name) return
        if (leads) pass()
        name = chart.config.sync
        group.join(name)
      }
      join()
      return {
        afterRender: join,
        destroy() {
          off()
          if (leads) pass()
          group.leave()
        },
      }
    },
  }
}
