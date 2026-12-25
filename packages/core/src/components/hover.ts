import type { Highlight, Hit } from '../interaction.ts'
import { estimateTextWidth, LINE_HEIGHT, round } from '../layout.ts'
import { h, type VNode } from '../vnode.ts'

/** Series wrapper so hover marks pick up the series color from CSS. */
function seriesGroup(
  seriesIndex: number,
  color: string | undefined,
  child: VNode,
  clip?: string,
): VNode {
  return h(
    'g',
    {
      key: seriesIndex,
      class: ['tc-series', `tc-series-${seriesIndex + 1}`],
      style: { '--tc-series-color': color },
      'clip-path': clip,
    },
    child,
  )
}

/** A halo around the hit, in the color of its series. */
function halo(hit: Hit, mark: Extract<Highlight, { kind: 'halo' }>): VNode | undefined {
  const item = hit.items.find((i) => i.seriesIndex === hit.seriesIndex) ?? hit.items[0]
  if (!item || item.outside) return undefined
  return seriesGroup(
    item.seriesIndex,
    item.color,
    h('path', {
      class: 'tc-hover-mark',
      d: mark.d,
      style: `transform:translate(${round(mark.x ?? 0)}px,${round(mark.y ?? 0)}px)`,
    }),
    mark.clip,
  )
}

/** The line of the hit's series, drawn again over the others. */
function seriesLine(hit: Hit, mark: Extract<Highlight, { kind: 'line' }>): VNode | undefined {
  const item = hit.items[0]
  if (!item) return undefined
  return h(
    'g',
    { key: 'line' },
    seriesGroup(
      item.seriesIndex,
      item.color,
      h('path', { class: 'tc-line tc-hover-line', d: mark.d }),
      mark.clip,
    ),
  )
}

/**
 * Hover marks drawn below the series: the band behind the hovered category
 * (bars), a crosshair through it (point charts; a spoke in radars), or a
 * halo that asks to stay `under` the chart (sankey flows).
 */
export function hoverUnderlay(hit: Hit, crosshair = true): VNode {
  const { area, highlight: mark = { kind: 'crosshair' } } = hit
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    crosshair &&
    h('line', { class: 'tc-crosshair', x1: round(x1), x2: round(x2), y1: round(y1), y2: round(y2) })
  return h(
    'g',
    { class: 'tc-hover', 'aria-hidden': 'true' },
    mark.kind === 'halo'
      ? mark.under && halo(hit, mark)
      : mark.kind === 'band'
        ? h('rect', {
            class: 'tc-hover-band',
            x: round(mark.x),
            y: round(mark.y),
            width: round(mark.width),
            height: round(mark.height),
          })
        : mark.kind === 'spoke'
          ? line(mark.x1, mark.y1, mark.x2, mark.y2)
          : mark.kind === 'crosshair' && line(hit.x, area.y, hit.x, area.y + area.height),
  )
}

/**
 * Hover marks drawn above the series: a halo (pie slices), or an active dot
 * on every value in sight of point charts (of the series' `shape`, if given);
 * `points: false` leaves the dots out.
 */
export function hoverOverlay(
  hit: Hit,
  radius = 4,
  shape?: (slot: number, x: number, y: number, r: number) => string,
  points = true,
): VNode {
  const mark = hit.highlight
  return h(
    'g',
    { class: 'tc-hover', 'aria-hidden': 'true' },
    mark?.kind === 'halo'
      ? !mark.under && halo(hit, mark)
      : [
          mark?.kind === 'line' && seriesLine(hit, mark),
          points &&
            mark?.kind !== 'band' &&
            hit.items.map(
              (item) =>
                item.y !== null &&
                !item.outside &&
                seriesGroup(
                  item.seriesIndex,
                  item.color,
                  shape
                    ? h('path', {
                        class: 'tc-point tc-point-active tc-marker',
                        d: shape(item.seriesIndex, item.x, item.y, radius),
                      })
                    : h('circle', {
                        class: 'tc-point tc-point-active',
                        cx: round(item.x),
                        cy: round(item.y),
                        r: radius,
                      }),
                ),
            ),
        ],
  )
}

/**
 * The value under the pointer (`hit.cursor`): a line through it across the
 * plot and the value in a tag on the value axis, drawn above the axes. Nothing
 * for a hit without one (keyboard, charts without a value axis).
 */
export function hoverValue(hit: Hit, fontSize: number): VNode | undefined {
  const { cursor, area } = hit
  if (!cursor) return undefined
  const { position: at, side, inside } = cursor
  const right = area.x + area.width
  const bottom = area.y + area.height
  const padX = 4
  const w = estimateTextWidth(cursor.text, fontSize) + padX * 2
  const hgt = Math.round(fontSize * LINE_HEIGHT) + 2
  // Where the tick labels of the axis are, or just inside the plot when it is hidden.
  const gap = 8 - padX
  let x: number
  let y: number
  if (side === 'bottom') {
    x = Math.min(Math.max(at - w / 2, area.x), right - w)
    y = inside ? bottom - hgt - 2 : bottom + gap
  } else {
    y = Math.min(Math.max(at - hgt / 2, area.y - hgt / 2), bottom - hgt / 2)
    if (side === 'left') x = inside ? area.x + 2 : area.x - gap - w
    else x = inside ? right - w - 2 : right + gap
  }
  return h(
    'g',
    { class: 'tc-hover tc-crosshair-value', 'aria-hidden': 'true' },
    h(
      'line',
      side === 'bottom'
        ? {
            class: 'tc-crosshair',
            x1: round(at),
            x2: round(at),
            y1: round(area.y),
            y2: round(bottom),
          }
        : {
            class: 'tc-crosshair',
            x1: round(area.x),
            x2: round(right),
            y1: round(at),
            y2: round(at),
          },
    ),
    h('rect', {
      class: 'tc-crosshair-tag',
      x: round(x),
      y: round(y),
      width: round(w),
      height: hgt,
      rx: 3,
    }),
    h(
      'text',
      {
        class: 'tc-crosshair-label',
        x: round(x + w / 2),
        y: round(y + hgt / 2),
        dy: '0.32em',
        'text-anchor': 'middle',
      },
      cursor.text,
    ),
  )
}
