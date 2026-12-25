/**
 * Icons beside names: a small drawing (a logo, a flag) given as plain data
 * with a series, slice or ring, and shown wherever the chart writes its name:
 * the legend, the tooltip and the end labels.
 *
 * An icon is path data, never markup, so one from user data cannot bring in
 * elements, scripts or requests, and an export can take it along.
 */
import { type ChartConfig, chartModel } from '../chart.ts'
import { round } from '../layout.ts'
import { h, type VNode } from '../vnode.ts'
import { isRecord, list } from './clean.ts'

/** One path of an icon. */
export interface IconPath {
  /** Path data, as in the `d` of an SVG `<path>`. */
  d: string
  /** Fill color. Defaults to the color of the text, or to none for a path with a `stroke`. */
  fill?: string
  /** Stroke color, e.g. `'currentColor'` for outline icons. Defaults to none. */
  stroke?: string
  /** Stroke width in units of the `viewBox`. Defaults to `2`. */
  strokeWidth?: number
}

/** An icon of one or more paths. */
export interface IconShape {
  /** The box the paths are drawn in. Defaults to `'0 0 24 24'`; a wide one gives a wide icon. */
  viewBox?: string
  paths: readonly (string | IconPath)[]
}

/**
 * An icon beside a name: the path data of a one-color icon drawn in a
 * 24 × 24 box, in the color of the text, or an {@link IconShape}.
 */
export type Icon = string | IconShape

/** Height of an icon, in the font size of its name. */
const HEIGHT = 1.25
/** The widest an icon gets, in its height: a wider one is fitted into that. */
const WIDEST = 4
/** Space between an icon and its name, in the font size. */
const GAP = 0.4

/** The box and the paths of an icon; `null` for anything that draws nothing. */
function read(icon: unknown): { box: number[]; paths: IconPath[] } | null {
  const shape = (isRecord(icon) ? icon : { paths: [icon] }) as Partial<IconShape>
  const paths = list(shape.paths).flatMap((path) => {
    const p = (isRecord(path) ? path : { d: path }) as unknown as IconPath
    return typeof p.d === 'string' && p.d ? p : []
  })
  if (!paths.length) return null
  const box = String(shape.viewBox ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const [, , width = 0, height = 0] = box
  const valid = box.length === 4 && box.every(Number.isFinite) && width > 0 && height > 0
  return { box: valid ? box : [0, 0, 24, 24], paths }
}

const widthOf = ([, , width = 1, height = 1]: number[]): number =>
  Math.min(WIDEST, width / height) * HEIGHT

/** Room an icon takes before its name at `fontSize`, in pixels: 0 without one. */
export function iconRoom(icon: Icon | undefined, fontSize: number): number {
  const shape = read(icon)
  return shape ? (widthOf(shape.box) + GAP) * fontSize : 0
}

/**
 * An icon as an `<svg>`: in HTML as large as the text around it, or in a
 * chart around y = 0, centered in the `room` before a name: past x = 0, or
 * before it for a name on the `left`.
 */
export function iconMark(
  icon: Icon | undefined,
  at?: { room: number; fontSize: number; left: boolean },
): VNode | null {
  const shape = read(icon)
  if (!shape) return null
  const width = widthOf(shape.box)
  const size = at
    ? {
        x: round(
          (at.room - (width + GAP) * at.fontSize) / 2 - (at.left ? at.room - GAP * at.fontSize : 0),
        ),
        y: round((-HEIGHT * at.fontSize) / 2),
        width: round(width * at.fontSize),
        height: round(HEIGHT * at.fontSize),
      }
    : { width: `${round(width)}em`, height: `${HEIGHT}em` }
  return h(
    'svg',
    { key: 'icon', class: 'tc-icon', ...size, viewBox: shape.box.join(' '), 'aria-hidden': 'true' },
    shape.paths.map(({ d, fill, stroke, strokeWidth }) =>
      h('path', {
        d,
        // A map, so values from data cannot inject CSS (see normalizeStyle).
        style: {
          fill: fill ?? (stroke ? 'none' : 'currentColor'),
          stroke,
          'stroke-width': stroke ? (strokeWidth ?? 2) : undefined,
        },
      }),
    ),
  )
}

/** Looks up the icon of a tooltip row: by its legend entry, or by its place in the data. */
export function iconsOf(
  config: ChartConfig<object>,
): (item: { seriesIndex: number; entry?: string }) => Icon | undefined {
  const items = config.type.legend?.(chartModel(config)) ?? []
  const { data } = config as { data?: unknown }
  // A chart that names its series itself has no legend entries.
  const own = list(isRecord(data) ? data.series : data)
  return ({ seriesIndex, entry }) =>
    items.length
      ? items.find((item) =>
          entry === undefined ? item.index === seriesIndex : item.key === entry,
        )?.icon
      : (own[seriesIndex] as { icon?: Icon } | undefined)?.icon
}
