import { estimateTextWidth, LINE_HEIGHT, type Rect, round } from '../layout.ts'
import type { BandScale } from '../scales/band.ts'
import { type ClassValue, h, type VNode } from '../vnode.ts'
import { finite, label, records, text } from './clean.ts'
import { toMs } from './moment.ts'

/** A category label, a number, or a date (on a time axis). */
type AnnotationLabel = string | number | Date

/**
 * A reference line or band drawn with the series: a target on the value
 * axis (`y: 99.9`), a normal range (`y: [40, 60]`), an event on the category
 * axis (`x: 'Jun'`, or a date on a time axis) or a period (`x: [from, to]`).
 * With both a single `x` and a single `y` it is a point: a dot at that
 * category and value, with its label beside it.
 */
export interface Annotation {
  /** A line at a value, or a band between two values, on the value axis. */
  y?: number | readonly [number, number]
  /** A line at a category (or a date on a time axis), or a band between two, on the category axis. */
  x?: AnnotationLabel | readonly [AnnotationLabel, AnnotationLabel]
  /** Short text next to the line or the point, or inside the band. */
  label?: string
  /** Where the label sits along the line or band. Defaults to `'end'` (right, or top). */
  position?: 'start' | 'end'
  /**
   * For a point: a line from the point to the category axis, marking when
   * something happened. The point is drawn as a ring.
   */
  stem?: boolean
  /**
   * For a point: its label in a pill with a status dot in the annotation's
   * color, placed above the point. The point is drawn as a ring.
   */
  badge?: boolean
  /**
   * Any CSS color; sets `--tc-annotation-color`.
   * Values that could inject CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color?: string
  /**
   * The dashes of the line: dash and gap length in pixels, or a full
   * `stroke-dasharray` such as `'6 3'`; `0` draws it solid. Sets
   * `--tc-annotation-dash`. Defaults to `'4 3'`.
   */
  dash?: number | string
  /**
   * Draw the label on a background (the surface color), so it reads where
   * it crosses lines and points. Defaults to `false`.
   */
  labelBackground?: boolean
  /**
   * For a point: its label in a callout, a box set off from the point with a
   * line leading back to it, above or below, to the right or left: clear of
   * the other annotations where there is room. It can lie over the lines of
   * the series. Defaults to `false`.
   */
  callout?: boolean
  /** Extra classes on the annotation group. */
  class?: ClassValue
  /** Stable identity for keyed updates. Defaults to the position in the list. */
  id?: string
}

/** How the layout maps data to pixels for annotations. */
export interface AnnotationScales {
  area: Rect
  /** Whether categories run along y (horizontal bars). */
  horizontal: boolean
  /** The side of the plot the axis beside it stands on. */
  side: 'left' | 'right'
  fontSize: number
  /** Pixel position of a value along the value axis. */
  value: (v: number) => number
  /** The category scale, and where a label lies among its categories (see `categoryPlaces()`). */
  band: BandScale
  place: (label: AnnotationLabel) => number
  /** Pixel position of a date, when the category axis is a time axis. */
  time?: (((date: Date) => number) & { utc?: boolean }) | undefined
}

/**
 * Pixel span of one label on the category axis, or of the categories from one
 * to another; `undefined` when there is nothing to mark. One label takes the
 * middle of its category, or of the gap between two for a date between them.
 */
function categorySpan(
  { time, band, place }: AnnotationScales,
  from: AnnotationLabel,
  to?: AnnotationLabel,
): readonly [number, number] | undefined {
  const pair = to !== undefined
  if (time) {
    const at = (label: AnnotationLabel) => time(new Date(toMs(label, time.utc)))
    const a = at(from)
    const b = pair ? at(to) : a
    return Number.isFinite(a + b) ? [a, b] : undefined
  }
  const a = place(from)
  const b = pair ? place(to) : a
  // A range covers the categories within it; a single label may stand between two.
  const first = pair ? Math.ceil(Math.min(a, b)) : Math.floor(a)
  const last = pair ? Math.floor(Math.max(a, b)) : Math.ceil(a)
  if (!(first >= 0 && last < band.domain.length && (!pair || first <= last))) return undefined
  const ends = [band.at(first), band.at(last)] as const
  if (pair) return [Math.min(...ends), Math.max(...ends) + band.bandwidth]
  const middle = (ends[0] + ends[1] + band.bandwidth) / 2
  return [middle, middle]
}

/** A value or a [from, to] pair, cleaned by `f`; `null` when anything is off. */
const span = <T>(v: unknown, f: (x: unknown) => T | null): T | readonly T[] | null => {
  if (!Array.isArray(v)) return f(v)
  const pair = v.map(f)
  return pair.length === 2 && !pair.includes(null) ? (pair as T[]) : null
}

/** Annotations from outside: lines or bands at finite values or labels, with text labels. */
export const cleanAnnotations = (v: unknown): Annotation[] | undefined =>
  v === undefined
    ? v
    : (records(v, (a) => ({
        ...a,
        y: a.y === undefined ? a.y : span(a.y, finite),
        x: a.x === undefined ? a.x : span(a.x, label),
        label: a.label == null ? undefined : text(a.label),
        color: typeof a.color === 'string' ? a.color : undefined,
        callout: a.callout === true,
      })).filter((a) => a.y !== null && a.x !== null && (a.x ?? a.y) !== undefined) as Annotation[])

const isPair = <T>(v: T | readonly [T, T]): v is readonly [T, T] => Array.isArray(v)

/** Values the value axis should include so every annotation shows. */
export function annotationValues(annotations: readonly Annotation[] | undefined): number[] {
  const out: number[] = []
  for (const a of cleanAnnotations(annotations) ?? []) {
    if (a.y === undefined) continue
    for (const v of isPair(a.y) ? a.y : [a.y]) if (Number.isFinite(v)) out.push(v)
  }
  return out
}

/** Room under the label of a line above the plot, between its baseline and the plot's top edge. */
const PAD = 4

/**
 * Pixels the plot needs above it for the labels of lines that cross it from
 * bottom to top (a value line on horizontal bars, a category line on
 * vertical ones): those labels stand above the plot, off the bars.
 */
export function annotationHead(
  annotations: readonly Annotation[] | undefined,
  horizontal: boolean,
  fontSize: number,
): number {
  const up = (cleanAnnotations(annotations) ?? []).some(
    (a) =>
      a.label &&
      a.position !== 'start' &&
      !(a.x !== undefined && a.y !== undefined) &&
      (horizontal ? a.y !== undefined && !isPair(a.y) : a.x !== undefined && !isPair(a.x)),
  )
  return up ? Math.ceil(fontSize * 0.92 * LINE_HEIGHT + PAD) : 0
}

/**
 * Annotation layers: bands go below the series, lines and labels above
 * them. Annotations outside the plot area are skipped.
 */
export function annotationLayers(
  annotations: readonly Annotation[] | undefined,
  scales: AnnotationScales,
): { under: VNode | null; over: VNode | null } {
  // Annotations may come from outside (thresholds from an API).
  annotations = cleanAnnotations(annotations)
  if (!annotations?.length) return { under: null, over: null }
  const { area, horizontal, fontSize } = scales
  const bands: VNode[] = []
  const lines: VNode[] = []
  // Plot edges: "across" is the axis the annotation spans, "along" the one it marks.
  const x0 = area.x
  const x1 = area.x + area.width
  const y0 = area.y
  const y1 = area.y + area.height
  const inside = (p: number, lo: number, hi: number) => p >= lo - 0.5 && p <= hi + 0.5
  const pad = PAD
  /**
   * Where an annotation lands: the pixel span it covers within the plot, and
   * whether it runs across x (a vertical line); `undefined` when it is off
   * the plot or names nothing on the axes.
   */
  const geometry = (a: Annotation): { a0: number; a1: number; vertical: boolean } | undefined => {
    let span: readonly [number, number]
    let vertical: boolean
    if (a.y !== undefined) {
      const [from, to] = isPair(a.y) ? a.y : [a.y, a.y]
      if (!Number.isFinite(from) || !Number.isFinite(to)) return undefined
      span = [scales.value(from), scales.value(to)]
      vertical = horizontal
    } else if (a.x !== undefined) {
      const found = isPair(a.x) ? categorySpan(scales, ...a.x) : categorySpan(scales, a.x)
      if (!found) return undefined
      span = found
      vertical = !horizontal
    } else {
      return undefined
    }
    const lo = Math.min(span[0], span[1])
    const hi = Math.max(span[0], span[1])
    const [min, max] = vertical ? [x0, x1] : [y0, y1]
    if (!inside(lo, min, max) && !inside(hi, min, max) && !(lo < min && hi > max)) return undefined
    return { a0: Math.max(lo, min), a1: Math.min(hi, max), vertical }
  }
  /** Where a point annotation (a single `x` and a single `y`) lands; `undefined` off the plot. */
  const pointOf = (a: Annotation): readonly [number, number] | undefined => {
    if (a.x === undefined || a.y === undefined || isPair(a.x) || isPair(a.y)) return undefined
    const along = categorySpan(scales, a.x)
    const v = scales.value(a.y)
    if (!along || !Number.isFinite(v)) return undefined
    const [c] = along
    const [px, py] = horizontal ? [v, c] : [c, v]
    return inside(px, x0, x1) && inside(py, y0, y1) ? [px, py] : undefined
  }
  const isPoint = (a: Annotation) =>
    a.x !== undefined && a.y !== undefined && !isPair(a.x) && !isPair(a.y)
  const dots = annotations.map(pointOf)
  const shapes = annotations.map((a) => (isPoint(a) ? undefined : geometry(a)))
  /** Where a point's stem ends: on the category axis (the bottom, or beside horizontal bars). */
  const foot = horizontal ? (scales.side === 'right' ? x1 : x0) : y1

  const textSize = fontSize * 0.92
  type Box = [number, number, number, number]
  /** Boxes labels keep clear of: the labels placed so far, and every line. */
  const placed: Box[] = []
  const obstacles: [number, Box][] = []
  shapes.forEach((g, i) => {
    if (!g || g.a1 - g.a0 > 0.5) return
    const at = g.a0
    obstacles.push([i, g.vertical ? [at - 1.5, y0, at + 1.5, y1] : [x0, at - 1.5, x1, at + 1.5]])
  })
  const DOT = 4
  dots.forEach((p, i) => {
    if (!p) return
    obstacles.push([i, [p[0] - DOT, p[1] - DOT, p[0] + DOT, p[1] + DOT]])
    if (annotations[i]?.stem) {
      obstacles.push([
        i,
        horizontal
          ? [Math.min(foot, p[0]), p[1] - 1.5, Math.max(foot, p[0]), p[1] + 1.5]
          : [p[0] - 1.5, p[1], p[0] + 1.5, foot],
      ])
    }
  })
  const apart = (box: Box, [l, t, r, b]: Box) =>
    box[2] <= l || box[0] >= r || box[3] <= t || box[1] >= b
  const clearOfLabels = (box: Box) => placed.every((p) => apart(box, p))
  const clear = (box: Box, own: number) =>
    clearOfLabels(box) && obstacles.every(([i, l]) => i === own || apart(box, l))

  /**
   * A label in a box away from the point at (`px`, `py`), and the line from
   * the box back to the point; nothing when no spot in the plot is free.
   */
  const callout = (text: string, px: number, py: number, own: number): VNode[] => {
    const size = fontSize * 0.92
    const w = estimateTextWidth(text, size) + 12
    const ht = size * 1.8
    const gap = 22
    // [left, top] of the box: up and to the right first, the way values rise.
    const spots: [number, number][] = [
      [px + gap * 0.6, py - gap - ht],
      [px - gap * 0.6 - w, py - gap - ht],
      [px - w / 2, py - gap - ht],
      [px + gap * 0.6, py + gap],
      [px - gap * 0.6 - w, py + gap],
      [px - w / 2, py + gap],
    ]
    const box = ([x, y]: [number, number]): Box => [x, y, x + w, y + ht]
    const within = ([x, y]: [number, number]) => x >= x0 && x + w <= x1 && y >= y0 && y + ht <= y1
    const spot =
      spots.find((s) => within(s) && clear(box(s), own)) ??
      spots.find((s) => within(s) && clearOfLabels(box(s)))
    if (!spot) return []
    const [l, t, r, b] = box(spot)
    placed.push([l, t, r, b])
    // From the nearest point of the box to the edge of the dot.
    const ex = Math.min(r, Math.max(l, px))
    const ey = Math.min(b, Math.max(t, py))
    const len = Math.hypot(ex - px, ey - py) || 1
    const sx = px + ((ex - px) / len) * (DOT + 2)
    const sy = py + ((ey - py) / len) * (DOT + 2)
    return [
      h('line', {
        class: 'tc-annotation-leader',
        x1: round(sx),
        y1: round(sy),
        x2: round(ex),
        y2: round(ey),
      }),
      h('rect', {
        class: 'tc-annotation-callout',
        x: round(l),
        y: round(t),
        width: round(w),
        height: round(ht),
        rx: 4,
      }),
      h(
        'text',
        {
          class: 'tc-annotation-label tc-annotation-callout-label',
          x: round(l + 6),
          y: round(t + ht / 2 + size * 0.35),
        },
        text,
      ),
    ]
  }

  annotations.forEach((a, index) => {
    const key = a.id ?? index
    // Groups are named by axis; the line, band and label inside by what they are.
    const attrs = (part?: string) => ({
      key: part ? `${key}-${part}` : key,
      class: [
        'tc-annotation',
        isPoint(a)
          ? 'tc-annotation-point'
          : a.y !== undefined
            ? 'tc-annotation-y'
            : 'tc-annotation-x',
        isPoint(a) && (a.stem || a.badge) && 'tc-annotation-marker',
        a.class,
      ],
      style: {
        '--tc-annotation-color': a.color,
        '--tc-annotation-dash': Number.isFinite(a.dash) ? `${a.dash}px` : a.dash,
      },
    })
    /** The label at a spot ([left edge, baseline]), on its background when asked for. */
    const labelAt = (spot: [number, number], w: number): VNode[] => {
      const size = fontSize * 0.92
      const text = h(
        'text',
        { class: 'tc-annotation-label', x: round(spot[0]), y: round(spot[1]) },
        a.label,
      )
      return a.labelBackground
        ? [
            h('rect', {
              class: 'tc-annotation-label-bg',
              x: round(spot[0] - 3),
              y: round(spot[1] - size),
              width: round(w + 6),
              height: round(size * 1.35),
              rx: 2,
            }),
            text,
          ]
        : [text]
    }
    const end = a.position !== 'start'

    const dot = dots[index]
    if (dot) {
      const [px, py] = dot
      let text: VNode[] | undefined
      if (a.label && a.callout) {
        text = callout(a.label, px, py, index)
      } else if (a.label) {
        // A badge is a pill around the text, with a status dot before it.
        const badge = a.badge
        const inset = fontSize * 0.6
        const r = fontSize * 0.3
        const indent = inset + 2 * r + fontSize * 0.35
        const w = estimateTextWidth(a.label, textSize) + (badge ? indent + inset : 0)
        // The label's height above its baseline and below it.
        const top = fontSize * (badge ? 1.18 : 1)
        const bottom = fontSize * (badge ? 0.52 : 0.25)
        const off = DOT + pad
        // Baselines beside, above and below the dot (plain text keeps its tighter fit).
        const mid = py + (badge ? (top - bottom) / 2 : fontSize * 0.35)
        const above = py - off - (badge ? bottom : 0)
        const below = py + off + (badge ? top : fontSize * 0.8)
        const beside: [number, number][] = [
          [px + off, mid],
          [px - off - w, mid],
        ]
        // Beside the dot, then above or below it, then at its corners; a badge above it first.
        const centered: [number, number][] = [
          [px - w / 2, above],
          [px - w / 2, below],
        ]
        const spots: [number, number][] = [
          ...(badge ? [...centered, ...beside] : [...beside, ...centered]),
          [px + off, below],
          [px + off, above],
          [px - off - w, below],
          [px - off - w, above],
        ]
        const box = ([x, y]: [number, number]): Box => [x, y - top, x + w, y + bottom]
        const within = (s: [number, number]) => s[0] >= x0 && s[0] + w <= x1
        // A label with no room in the plot is left out: the dot stays.
        const spot =
          spots.find((s) => within(s) && clear(box(s), index)) ??
          spots.find((s) => within(s) && clearOfLabels(box(s)))
        if (spot) {
          placed.push(box(spot))
          const [x, y] = spot
          const height = top + bottom
          text = badge
            ? [
                h(
                  'g',
                  { class: 'tc-annotation-badge' },
                  h('rect', {
                    class: 'tc-annotation-badge-box',
                    x: round(x),
                    y: round(y - top),
                    width: round(w),
                    height: round(height),
                    rx: round(height / 2),
                  }),
                  h('circle', {
                    class: 'tc-annotation-badge-dot',
                    cx: round(x + inset + r),
                    cy: round(y - (top - bottom) / 2),
                    r: round(r),
                  }),
                  labelAt([x + indent, y], w - indent - inset),
                ),
              ]
            : labelAt(spot, w)
        }
      }
      lines.push(
        h(
          'g',
          attrs(),
          a.stem &&
            h('line', {
              class: 'tc-annotation-stem',
              x1: round(horizontal ? foot : px),
              x2: round(px),
              y1: round(py),
              y2: round(horizontal ? py : foot),
            }),
          h('circle', { class: 'tc-annotation-dot', cx: round(px), cy: round(py), r: DOT }),
          text,
        ),
      )
      return
    }
    const shape = shapes[index]
    if (!shape) return
    const { a0, a1, vertical } = shape

    // Label: candidate spots in order of preference, inside the plot area; the
    // first that covers neither an earlier label nor another line wins (or the first one).
    let label: VNode[] | undefined
    if (a.label) {
      const w = estimateTextWidth(a.label, textSize)
      const line = a1 - a0 <= 0.5
      // [left edge, baseline] of each spot.
      const spots: [number, number][] = []
      if (vertical && line && end) {
        // Above the plot, centered on the line (the layout keeps room for it), kept within the plot's width.
        spots.push([Math.min(Math.max(a0 - w / 2, x0), x1 - w), y0 - pad])
      }
      if (vertical) {
        // Beside a line or at the start of a band; on the other side if it would
        // run out, and then on the other side anyway, stepping along the line.
        const after = a0 + pad
        const before = line ? a0 - pad - w : Math.max(x0, a1 - pad - w)
        const sides = after + w <= x1 ? [after, before] : [before, after]
        const top = end ? y0 + fontSize : y1 - pad
        const step = (end ? 1 : -1) * fontSize * 1.2
        for (const x of sides) {
          if (x < x0 || x + w > x1) continue
          for (let k = 0; k < 3; k++) spots.push([x, top + k * step])
        }
        if (!spots.length) spots.push([Math.max(x0 + pad, sides[0] as number), top])
      } else {
        // At the preferred end above or below, then at the other end.
        const near = end ? x1 - pad - w : x0 + pad
        const far = end ? x0 + pad : x1 - pad - w
        for (const x of [near, far]) {
          if (line) spots.push([x, a0 - pad], [x, a0 + fontSize])
          else spots.push([x, a0 + fontSize], [x, a1 - pad])
        }
      }
      const box = ([x, y]: [number, number]): Box => [x, y - fontSize, x + w, y + fontSize * 0.25]
      // Nothing free: at least keep off the other labels; a line through text reads better than text on text.
      const spot =
        spots.find((s) => clear(box(s), index)) ??
        spots.find((s) => clearOfLabels(box(s))) ??
        (spots[0] as [number, number])
      placed.push(box(spot))
      label = labelAt(spot, w)
    }

    if (a1 - a0 > 0.5) {
      // A band below the series; its label goes with the lines, above them.
      const d = vertical
        ? `M${round(a0)},${round(y0)}H${round(a1)}V${round(y1)}H${round(a0)}Z`
        : `M${round(x0)},${round(a0)}H${round(x1)}V${round(a1)}H${round(x0)}Z`
      bands.push(h('g', attrs(), h('path', { class: 'tc-annotation-band', d })))
      if (label) lines.push(h('g', attrs('label'), label))
      return
    }
    // A line across the plot area.
    const at = round(a0)
    lines.push(
      h(
        'g',
        attrs(),
        h(
          'line',
          vertical
            ? { class: 'tc-annotation-line', x1: at, x2: at, y1: round(y0), y2: round(y1) }
            : { class: 'tc-annotation-line', x1: round(x0), x2: round(x1), y1: at, y2: at },
        ),
        label,
      ),
    )
  })

  return {
    under: bands.length
      ? h('g', { key: 'annotations-under', class: 'tc-annotations', 'aria-hidden': 'true' }, bands)
      : null,
    over: lines.length
      ? h('g', { key: 'annotations-over', class: 'tc-annotations', 'aria-hidden': 'true' }, lines)
      : null,
  }
}
