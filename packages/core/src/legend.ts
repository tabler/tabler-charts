import type { SwatchShape } from './features.ts'
import { h, type VNode } from './vnode.ts'

/** One legend entry: a series (or a slice, for part-to-whole charts). */
export interface LegendItem {
  /** Stable identity, used to toggle it. */
  key: string
  name: string
  /** Color slot: the entry wears `.tc-series-{index + 1}`. */
  index: number
  /** Custom color overriding the slot. */
  color?: string
  /** Hidden by default (e.g. `series.hidden`). */
  hidden?: boolean
  /**
   * Show a short line instead of the dot: dashed with `dash` (a
   * `stroke-dasharray`), with the dot on it when `point` is set.
   */
  line?: { dash?: string | undefined; point?: boolean }
}

export interface LegendOptions {
  /**
   * Where the legend goes: above or below the chart, or beside it (`'left'`,
   * `'right'`, mirrored in a right-to-left chart) with its entries stacked
   * and the chart in the remaining width. `'auto'` puts it on the right when
   * the chart keeps two thirds of the container that way, and below
   * otherwise; `'auto-left'` does the same on the left. Defaults to `'top'`.
   */
  position?: 'top' | 'bottom' | 'left' | 'right' | 'auto' | 'auto-left'
  /**
   * Keep the legend inside the chart's `height`: a legend above or below the
   * chart takes its height from the plot, so a chart with `height: 240` is
   * 240 pixels tall with its legend (cards in a row stay the same size).
   * Only with a `height` in pixels. Defaults to `false`: the legend adds to it.
   */
  withinHeight?: boolean
}

/**
 * Legend content: one toggle button per entry. Buttons are native, so they
 * are focusable and work with Enter/Space; `aria-pressed` reflects visibility.
 * `shape` gives the swatches the point shapes of their slots.
 */
export function legendContent(
  items: readonly LegendItem[],
  hidden: ReadonlySet<string>,
  shape?: SwatchShape,
): VNode {
  return h(
    'div',
    { class: 'tc-legend-items' },
    items.map((item) => {
      const off = hidden.has(item.key)
      return h(
        'button',
        {
          key: item.key,
          type: 'button',
          class: [
            'tc-legend-item',
            'tc-series',
            `tc-series-${item.index + 1}`,
            off && 'tc-legend-item-hidden',
          ],
          // A map, so values from data cannot inject CSS (see normalizeStyle).
          style: {
            '--tc-series-color': item.color,
            '--tc-series-dash': item.line?.dash,
            ...shape?.(item.index),
          },
          'aria-pressed': off ? 'false' : 'true',
          'data-key': item.key,
        },
        item.line
          ? h(
              'span',
              { class: 'tc-legend-line', 'aria-hidden': 'true' },
              h('svg', { viewBox: '0 0 16 2' }, h('line', { x1: 0, y1: 1, x2: 16, y2: 1 })),
              item.line.point && h('span', { class: 'tc-legend-swatch' }),
            )
          : h('span', { class: 'tc-legend-swatch', 'aria-hidden': 'true' }),
        h('span', { class: 'tc-legend-name' }, item.name),
      )
    }),
  )
}

/** Keys hidden by default, from the entries' own `hidden` flags. */
export function defaultHidden(items: readonly LegendItem[]): Set<string> {
  return new Set(items.filter((item) => item.hidden).map((item) => item.key))
}
