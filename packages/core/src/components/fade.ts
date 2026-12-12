import { h, type VNode } from '../vnode.ts'

/**
 * A vertical luminance mask shared by all gradient areas of a chart (line, area, sparkline). Areas keep their
 * series color from CSS; the mask only fades them, with stop opacities read
 * from `--tc-area-gradient-start` / `--tc-area-gradient-end`.
 */
export function fadeMask(id: string): VNode {
  return h(
    'mask',
    { id, maskContentUnits: 'objectBoundingBox' },
    h(
      'linearGradient',
      { id: `${id}-gradient`, x1: 0, y1: 0, x2: 0, y2: 1 },
      h('stop', { class: 'tc-fade-start', offset: 0 }),
      h('stop', { class: 'tc-fade-end', offset: 1 }),
    ),
    h('rect', { width: 1, height: 1, fill: `url(#${id}-gradient)` }),
  )
}

/**
 * The mask of a forecast area (past a series' `dashFrom`): diagonal stripes
 * over a faint wash, in user space so the stripes line up across series.
 * Their strength comes from `--tc-forecast-hatch` / `--tc-forecast-wash`.
 */
export function hatchMask(id: string): VNode {
  const all = { x: -1e5, y: -1e5, width: 2e5, height: 2e5 }
  return h(
    'mask',
    { id, maskUnits: 'userSpaceOnUse', ...all },
    h(
      'pattern',
      {
        id: `${id}-stripes`,
        patternUnits: 'userSpaceOnUse',
        width: 6,
        height: 6,
        patternTransform: 'rotate(45)',
      },
      h('line', { class: 'tc-forecast-hatch', x1: 0, y1: 0, x2: 0, y2: 6 }),
    ),
    h('rect', { class: 'tc-forecast-wash', ...all }),
    h('rect', { ...all, fill: `url(#${id}-stripes)` }),
  )
}

/** The ways a bar grows, in pixels: its data end is up, down, right or left of its base. */
export type BarDirection = 'up' | 'down' | 'right' | 'left'

/** Gradient ends per direction: from the data end (opaque) to the base. */
const BAR_GRADIENTS: Record<BarDirection, [number, number, number, number]> = {
  up: [0, 0, 0, 1],
  down: [0, 1, 0, 0],
  right: [1, 0, 0, 0],
  left: [0, 0, 1, 0],
}

/**
 * Luminance masks for gradient bars (`fill: 'gradient'`), one per direction
 * (`${id}-up` …): each bar keeps its series color at its data end and fades
 * toward its base, by `--tc-bar-gradient-start` / `--tc-bar-gradient-end`.
 */
export function barFadeMasks(id: string): VNode[] {
  return (Object.keys(BAR_GRADIENTS) as BarDirection[]).map((direction) => {
    const [x1, y1, x2, y2] = BAR_GRADIENTS[direction]
    const mask = `${id}-${direction}`
    return h(
      'mask',
      { key: mask, id: mask, maskContentUnits: 'objectBoundingBox' },
      h(
        'linearGradient',
        { id: `${mask}-gradient`, x1, y1, x2, y2 },
        h('stop', { class: 'tc-bar-fade-start', offset: 0 }),
        h('stop', { class: 'tc-bar-fade-end', offset: 1 }),
      ),
      h('rect', { width: 1, height: 1, fill: `url(#${mask}-gradient)` }),
    )
  })
}
