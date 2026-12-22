import type { ChartType } from '../chart.ts'
import type { Hit, Interaction } from '../interaction.ts'
import type { InsetsInput } from '../layout.ts'
import { round } from '../layout.ts'
import { barPath } from '../shapes/bar.ts'
import { h } from '../vnode.ts'
import type { Annotation } from './annotations.ts'
import {
  type CartesianOptions,
  type CategoryAxisOptions,
  cartesianLayout,
  categoryInteraction,
  type Label,
  labelKey,
  seriesTable,
  type ValueAxisOptions,
} from './cartesian.ts'
import { cleanData, finite, label, records, text } from './clean.ts'

/** One step: a change of the running total, or the total itself. */
export interface WaterfallStep {
  /** The category under the bar. */
  name: Label
  /**
   * How much the running total changes: up for a positive value, down for a
   * negative one. On a `total` step, the value the total is set to (the
   * starting amount); leave it out there to show the total reached so far.
   */
  value?: number | null
  /** The bar shows the running total, from zero, instead of a change. */
  total?: boolean
}

export interface WaterfallOptions {
  /** The steps, in order: each change starts where the one before ended. */
  data: readonly WaterfallStep[]
  /** Thin lines from the end of each bar to the start of the next one. Defaults to `true`. */
  connectors?: boolean
  /** Maximum bar width in pixels. Defaults to `48`. */
  maxBarWidth?: number
  /** Share of each category left empty between bars, `0…1`. Defaults to `0.3`. */
  groupPadding?: number
  /** Corner radius of the bars, at the end they grow to. Defaults to `2`. */
  radius?: number
  /** Name of a change in the tooltip and the table. Defaults to `'Change'`. */
  changeName?: string
  /** Name of the running total in the tooltip and the table. Defaults to `'Total'`. */
  totalName?: string
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
  x?: CategoryAxisOptions
  y?: ValueAxisOptions
  /** Reference lines and bands, e.g. a target for the total. */
  annotations?: readonly Annotation[]
}

const UP = 'var(--tc-up-color,var(--tc-color-6))'
const DOWN = 'var(--tc-negative-color,var(--tc-color-8))'
const TOTAL = 'var(--tc-waterfall-total-color,var(--tc-color-1))'

/** A step as it is drawn: where its bar starts and ends, and what it shows. */
interface Bar {
  from: number
  to: number
  /** The change, or `null` for a total and for a step without a value (no bar). */
  change: number | null
  total: boolean
  drawn: boolean
}

/** The running total through the steps. A change without a value leaves it as it is. */
function bars(data: readonly WaterfallStep[]): Bar[] {
  let sum = 0
  return data.map((step) => {
    const value = finite(step.value)
    const from = step.total ? 0 : sum
    if (step.total) sum = value ?? sum
    else sum += value ?? 0
    return {
      from,
      to: sum,
      change: step.total ? null : value,
      total: !!step.total,
      drawn: !!step.total || value !== null,
    }
  })
}

/** The steps as two series, for the shared axes, tooltip and table: the changes and the running total. */
function asCartesian(options: WaterfallOptions, steps: readonly Bar[]): CartesianOptions {
  const out: CartesianOptions = {
    data: {
      labels: options.data.map((step) => step.name),
      series: [
        { name: options.changeName ?? 'Change', values: steps.map((bar) => bar.change) },
        { name: options.totalName ?? 'Total', values: steps.map((bar) => bar.to) },
      ],
    },
  }
  if (options.x) out.x = options.x
  if (options.y) out.y = options.y
  if (options.padding !== undefined) out.padding = options.padding
  if (options.annotations) out.annotations = options.annotations
  return out
}

/**
 * Waterfall chart: how a total comes about, step by step. Each bar starts
 * where the one before ended and goes up (`--tc-up-color`) or down
 * (`--tc-negative-color`) by its value; a `total` step is a bar from zero
 * (`--tc-waterfall-total-color`).
 *
 * ```ts
 * new Chart('#el', {
 *   type: waterfall,
 *   data: [
 *     { name: 'Revenue', value: 420, total: true },
 *     { name: 'Costs', value: -180 },
 *     { name: 'Tax', value: -60 },
 *     { name: 'Profit', total: true },
 *   ],
 * })
 * ```
 */
export const waterfall: ChartType<WaterfallOptions> = {
  name: 'waterfall',
  clean: (options) => ({
    ...cleanData((data) =>
      records(data, (step) => ({
        ...step,
        name: label(step.name),
        value: finite(step.value),
        total: step.total === true,
      })),
    )(options),
    changeName: options.changeName == null ? undefined : text(options.changeName),
    totalName: options.totalName == null ? undefined : text(options.totalName),
  }),
  render(options, ctx) {
    const { maxBarWidth = 48, groupPadding = 0.3, radius = 2 } = options
    const steps = bars(options.data)
    const cartesian = asCartesian(options, steps)
    const layout = cartesianLayout(cartesian, ctx, {
      scale: 'band',
      zero: true,
      // Every level the running total passes, not the changes themselves.
      values: steps.flatMap((bar) => [bar.from, bar.to]),
      paddingInner: groupPadding,
      paddingOuter: groupPadding / 2,
    })
    const { x, y, labels } = layout
    const width = Math.max(0, Math.min(maxBarWidth, x.bandwidth))
    const left = (i: number) => x.at(i) + (x.bandwidth - width) / 2
    const colorOf = (bar: Bar) => (bar.total ? TOTAL : bar.to < bar.from ? DOWN : UP)

    const base = categoryInteraction(layout, cartesian, ctx, (_, i) => {
      const bar = steps[i] as Bar
      const a = y(bar.from)
      const b = y(bar.to)
      return {
        x: left(i) + width / 2,
        y: b,
        box: { x: left(i), y: Math.min(a, b), width, height: Math.abs(a - b) },
        color: colorOf(bar),
      }
    })
    // A change is written with its sign; the running total of a change is read
    // in the tooltip only, so a value label writes one number per bar.
    const read = (hit: Hit | null): Hit | null => {
      const bar = hit && steps[hit.index]
      if (!hit || !bar) return hit
      return {
        ...hit,
        items: hit.items.flatMap((item) => {
          if (item.seriesIndex === 0) {
            if (item.value === null) return []
            return { ...item, text: item.value > 0 ? `+${item.text}` : item.text }
          }
          return bar.total ? item : { ...item, marked: null }
        }),
      }
    }
    const interaction: Interaction = {
      ...base,
      hitIndex: (i, s) => read(base.hitIndex(i, s)),
      hitTest: (px, py) => read(base.hitTest(px, py)),
    }

    const marks = steps.map((bar, i) =>
      bar.drawn
        ? h('path', {
            key: labelKey(labels[i] as Label),
            class: [
              'tc-waterfall-bar',
              bar.total
                ? 'tc-waterfall-total'
                : bar.to < bar.from
                  ? 'tc-waterfall-down'
                  : 'tc-waterfall-up',
            ],
            d: barPath(left(i), width, y(bar.from), y(bar.to), radius),
          })
        : null,
    )
    // From the level a bar ends on to the bar that starts there.
    const connectors =
      options.connectors !== false &&
      steps.slice(0, -1).map((bar, i) => {
        if (!bar.drawn || !steps[i + 1]?.drawn) return null
        const level = round(y(bar.to))
        const [a, b] = [left(i), left(i + 1)].sort((p, q) => p - q) as [number, number]
        return h('path', {
          key: `to-${labelKey(labels[i + 1] as Label)}`,
          class: 'tc-waterfall-connector',
          d: `M${round(a + width)},${level}H${round(b)}`,
        })
      })

    const content = [
      h('defs', { key: 'defs' }, layout.clip.def),
      layout.background,
      h(
        'g',
        { key: 'series', class: 'tc-series-list tc-waterfall-bars', 'clip-path': layout.clip.url },
        connectors,
        marks,
      ),
      layout.foreground,
    ]
    return { content, interaction }
  },
  table: (options, ctx, limit) => seriesTable(asCartesian(options, bars(options.data)), ctx, limit),
}
