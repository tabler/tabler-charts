import type { SwatchShape } from './features.ts'
import type { Hit, HitItem } from './interaction.ts'
import { swatch } from './swatch.ts'
import { type ChildInput, h, type VNode } from './vnode.ts'

/**
 * Where a tooltip for `hit` belongs, in chart pixels: the pointer when it
 * drives the highlight, otherwise the focused value (keyboard).
 */
export function hitAnchor(hit: Hit, pointer?: { x: number; y: number }): { x: number; y: number } {
  if (pointer) return pointer
  const item = hit.items.find((i) => i.seriesIndex === hit.seriesIndex) ?? hit.items[0]
  if (hit.highlight?.kind === 'spoke' && item?.y != null) return { x: item.x, y: item.y }
  if (hit.axis === 'y') return { x: item?.x ?? hit.x, y: hit.y ?? hit.area.y }
  return { x: hit.x, y: item?.y ?? hit.area.y + hit.area.height / 2 }
}

export interface TooltipOptions {
  /**
   * Colors of the tooltip: `'dark'` (the default) is a dark box with light
   * text, `'light'` a white one with dark text. Both keep their colors in
   * dark mode; the `--tc-tooltip-*` tokens tune them.
   */
  theme?: 'dark' | 'light'
  /**
   * Custom content for a hit: VNodes built with `h()` or plain text.
   * Rendered safely (no HTML parsing), inside `.tc-tooltip`.
   */
  format?: (hit: Hit) => ChildInput
  /** Extra content below the default rows (e.g. a total), in `.tc-tooltip-footer`. */
  footer?: (hit: Hit) => ChildInput
}

/**
 * Default tooltip content: the category title and one row per series
 * (`shape` gives their swatches the point shapes of their slots, `icon` draws
 * what stands before their names). A hit on a whole line has one row per
 * moment under the name of the line, so the icon stands in the title.
 */
export function tooltipContent(
  hit: Hit,
  options: TooltipOptions = {},
  shape?: SwatchShape,
  icon?: (item: HitItem) => VNode | null,
): VNode {
  const whole = hit.highlight?.kind === 'line' ? hit.items[0] : undefined
  const body: ChildInput = options.format
    ? options.format(hit)
    : [
        hit.title && h('div', { class: 'tc-tooltip-title' }, whole && icon?.(whole), hit.title),
        hit.items.map((item) => {
          const row = (key: string | number, name: string, text: string, color?: string) =>
            h(
              'div',
              {
                key,
                class: [
                  'tc-tooltip-item',
                  'tc-series',
                  `tc-series-${item.seriesIndex + 1}`,
                  key !== item.seriesIndex && 'tc-tooltip-trend',
                  hit.seriesIndex === item.seriesIndex && 'tc-tooltip-item-active',
                ],
                style: { '--tc-series-color': color, ...shape?.(item.seriesIndex) },
              },
              swatch('tooltip'),
              !whole && key === item.seriesIndex && icon?.(item),
              h('span', { class: 'tc-tooltip-name' }, name),
              h('span', { class: 'tc-tooltip-value' }, text),
            )
          return [
            row(item.seriesIndex, item.name, item.text, item.color),
            // The named trend lines of the series, under it.
            hit.trends?.map(
              (trend, n) =>
                trend.seriesIndex === item.seriesIndex &&
                row(`${item.seriesIndex}-${n}`, trend.name, trend.text, trend.color),
            ),
          ]
        }),
        options.footer && h('div', { class: 'tc-tooltip-footer' }, options.footer(hit)),
      ]
  return h('div', { class: 'tc-tooltip-content' }, body)
}

export interface TooltipPlacement {
  x: number
  y: number
  side: 'left' | 'right'
}

/**
 * Place a `width × height` tooltip next to an anchor within `bounds` (from
 * `bounds.x`, `bounds.y`, 0 by default): right of the anchor, or left when it
 * would overflow (the other way round with `rtl`), vertically centered on the
 * pointer and clamped.
 */
export function placeTooltip(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
  bounds: { x?: number; y?: number; width: number; height: number },
  offset = 12,
  rtl = false,
): TooltipPlacement {
  const { x: left = 0, y: top = 0 } = bounds
  const fitsRight = anchor.x + offset + size.width <= left + bounds.width
  const fitsLeft = anchor.x - offset - size.width >= left
  // The side read first, unless only the other one has room.
  const side = (rtl ? fitsLeft || !fitsRight : fitsLeft && !fitsRight) ? 'left' : 'right'
  const rawX = side === 'right' ? anchor.x + offset : anchor.x - offset - size.width
  const x = Math.max(left, Math.min(rawX, left + bounds.width - size.width))
  const y = Math.max(top, Math.min(anchor.y - size.height / 2, top + bounds.height - size.height))
  return { x: Math.round(x), y: Math.round(y), side }
}
