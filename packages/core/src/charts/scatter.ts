import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, TableContext } from '../chart.ts'
import { axis, axisTitle, type Tick, thinTicks } from '../components/axis.ts'
import { grid } from '../components/grid.ts'
import { features } from '../features.ts'
import { formatDetail, formatNumber } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { estimateTextWidth, type InsetsInput, inSight, type Rect, round } from '../layout.ts'
import { extent } from '../scales/extent.ts'
import type { LinearScale } from '../scales/linear.ts'
import { circlePath } from '../shapes/circle.ts'
import { type ChildInput, type ClassValue, h } from '../vnode.ts'
import {
  domainOf,
  markerShape,
  plotClip,
  plottable,
  tickCount,
  type ValueAxisOptions,
  valueScale,
  valueTicks,
} from './cartesian.ts'
import { numberCell } from './cell.ts'
import { cleanData, finite, isRecord, named, records, text } from './clean.ts'
import { axisFrame } from './frame.ts'
import type { Icon } from './icons.ts'
import { groupAttrs, keyOf, legendItems } from './named.ts'
import type { ScatterTrendInput } from './trend.ts'

/** A point of a scatter or bubble chart. */
export interface ScatterPoint {
  /** A number on a value axis; on a category axis, the label the point stands at. */
  x: number | string
  y: number
  /** Bubble size; the circle area is proportional to it. */
  size?: number
  /** Name shown in the tooltip and table (e.g. a country); with `pointLabels`, written beside the point. */
  label?: string
  /**
   * An image drawn at the point in place of its dot (a flag, a logo): its
   * URL, fitted whole in a square of `imageSize`, or as large as the bubble
   * when the point has a `size`. An `http(s):`, `blob:` or `data:image/` URL,
   * or a relative one; any other is ignored and the point stays a dot. Only
   * images in `data:` URLs are kept in an exported picture of the chart.
   */
  image?: string
}

export interface ScatterSeries {
  name: string
  points: readonly ScatterPoint[]
  /** Stable identity for keyed updates and legend toggles. Defaults to `name`. */
  id?: string
  /**
   * Custom color; overrides the palette slot via `--tc-series-color`.
   * Values that could inject CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color?: string
  /**
   * A small drawing beside the name (a logo, a flag): path data in a 24 × 24
   * box, or `{ viewBox, paths }` with colors. Needs `@tabler/charts/icons` on
   * the core.
   */
  icon?: Icon
  /** Extra classes on the series group. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend). */
  hidden?: boolean
  /**
   * Write values on this series' marks, whatever the chart's `valueLabels`
   * says: `true` labels it even when the chart option is off, `false` leaves
   * it out. Needs `@tabler/charts/value-labels` on the core.
   */
  valueLabels?: boolean
  /**
   * The line of best fit through the points, in the color of the series:
   * `'linear'`, or `{ type: 'linear' }` with `color`, `dash`, `width` or
   * `class`. It runs from the lowest to the highest `x` and hides with the
   * series. The other trend lines need categories and are not drawn here,
   * and the line has no `name`: the tooltip reads the points. On value axes
   * only, not over categories. Needs `@tabler/charts/trend` on the core.
   */
  trend?: ScatterTrendInput | readonly ScatterTrendInput[]
}

export interface ScatterData {
  /**
   * Categories along x, in their order: the x axis then shows these names and
   * each point stands at the label its `x` names (points naming none are left
   * out). Without `labels`, points with a text `x` make the categories
   * themselves, in order of appearance.
   */
  labels?: readonly (string | number)[]
  series: readonly ScatterSeries[]
}

/** The plot of a scatter chart split in four (see `ScatterOptions.quadrants`). */
export interface ScatterQuadrants {
  /** The value on the x axis the vertical line stands at. Defaults to the middle of the plot (as it does over categories). */
  x?: number
  /** The value on the y axis the horizontal line stands at. Defaults to the middle of the plot. */
  y?: number
  /**
   * Text at the ends of the lines, saying what each direction means:
   * `left` and `right` under the ends of the line across the plot (the sides
   * swap with `rtl`), `top` and `bottom` beside the ends of the line down it.
   */
  labels?: { left?: string; right?: string; top?: string; bottom?: string }
}

export interface ScatterOptions {
  data: ScatterData
  /**
   * Horizontal value axis; `reverse` runs it from the right (the default with
   * `rtl`). Over categories only `show`, `title`, `grid` and `reverse` apply.
   */
  x?: ValueAxisOptions & { reverse?: boolean }
  /** Vertical value axis. */
  y?: ValueAxisOptions
  /** Radius of points without a size, in pixels. Defaults to `4`. */
  radius?: number
  /** Radius range for bubbles (points with `size`). Defaults to `{ min: 4, max: 24 }`. */
  size?: { min?: number; max?: number }
  /** Side of the square a point's `image` is fitted in, in pixels. Defaults to `24`. */
  imageSize?: number
  /**
   * Write the `label` of each point beside it: below it, or above, or to a
   * side where that place is taken. A label that would cover a point,
   * another label or a line of `quadrants`, or reach out of the plot, is left
   * out: the tooltip and the table still name the point. Defaults to `false`.
   */
  pointLabels?: boolean
  /**
   * Split the plot in four: a line across it and a line down it, crossing
   * at a value of each axis (`x`, `y`) or in the middle of the plot (`true`),
   * and text at the ends of the lines (`labels`). The axes reach to the
   * values the lines stand at.
   */
  quadrants?: boolean | ScatterQuadrants
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
}

/** Pointer distance (in pixels, beyond the radius) that still hits a point. */
const HIT_RADIUS = 24

/** Space between a point and its label. */
const LABEL_GAP = 3

/** URLs an image may be loaded from: the web, the page itself, or a relative path (no other scheme). */
const IMAGE_URL = /^(?:https?:|blob:|data:image\/|(?![a-z][a-z\d+.-]*:))/i

/**
 * The URL of a point's image without the space around it, or `undefined` when
 * it is not one to load. The scheme is read as a browser reads it, which drops
 * tabs and line breaks from a URL: `java\nscript:` is a scheme too. A URL that
 * starts with `//` stays allowed, as it leads to the web like `https:`.
 */
const imageUrl = (v: unknown): string | undefined => {
  const url = typeof v === 'string' ? v.trim() : ''
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what is removed
  return url && IMAGE_URL.test(url.replace(/[\u0000-\u0020]/g, '')) ? url : undefined
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

interface Placed {
  seriesIndex: number
  /** The place of the point among the drawn points of its series. */
  index: number
  point: ScatterPoint
  cx: number
  cy: number
  r: number
}

/**
 * The categories of the x axis, or `null` when it is a value axis: `data.labels`,
 * else every `x` in order of appearance once any of them is text.
 */
function categories(data: ScatterData): string[] | null {
  if (data.labels) return data.labels.map(String)
  if (!data.series.some((s) => s.points.some((p) => typeof p.x === 'string'))) return null
  return [...new Set(data.series.flatMap((s) => s.points.map((p) => String(p.x))))]
}

/** A point's bubble size, or `undefined` when it has none (or an invalid one). */
const sizeOf = (p: ScatterPoint): number | undefined =>
  p.size != null && Number.isFinite(p.size) && p.size > 0 ? p.size : undefined

/** The chart model: the categories, and the points that have a place along x. */
interface ScatterModel extends ScatterOptions {
  /** The categories of the x axis, or `null` when it is a value axis. */
  labels: string[] | null
  /** Where each category stands (the first of two with one name). */
  index: Map<string, number>
  /** The points of every series, without those that name no category: they take no part in the chart. */
  points: (readonly ScatterPoint[])[]
}

function prepare(options: ScatterOptions): ScatterModel {
  const labels = categories(options.data)
  const index = new Map((labels ?? []).map((label, i) => [label, i] as const).reverse())
  const points = options.data.series.map((s) =>
    labels ? s.points.filter((p) => index.has(String(p.x))) : s.points,
  )
  return { ...options, labels, index, points }
}

/** An `x` as text for the tooltip and the table: the category's name, or the formatted number. */
function xText(options: ScatterModel, locale: RenderContext['locale']) {
  const format = formatDetail(options.x?.format, locale)
  const named = !!options.labels
  return (value: number | string) =>
    named || typeof value === 'string' ? String(value) : format(value)
}

function renderScatter(options: ScatterModel, ctx: RenderContext) {
  const { width, height, fontSize, locale } = ctx
  const { labels, index } = options
  const xOptions = options.x ?? {}
  const yOptions = options.y ?? {}
  const radius = options.radius ?? 4
  const imageSize = options.imageSize ?? 24
  // Only points that can be plotted on both axes are drawn (a log axis has no zero).
  const all = options.points.map((points) =>
    points.filter(
      (p) => (labels || plottable(p.x as number, xOptions)) && plottable(p.y, yOptions),
    ),
  )
  const isHidden = (i: number) => ctx.hidden.has(keyOf(options.data.series[i] as ScatterSeries))
  const visible = all.filter((_, i) => !isHidden(i))
  const shown = visible.flat()
  const sizes = shown.map(sizeOf).filter((v): v is number => v !== undefined)
  const maxSize = extent(sizes)?.[1] ?? 0
  const rMin = options.size?.min ?? 4
  const rMax = options.size?.max ?? 24
  // Area-proportional bubbles: the radius grows with the square root of the size.
  const bubble = (size: number | undefined) =>
    size != null && size > 0 && maxSize > 0
      ? rMin + (rMax - rMin) * Math.sqrt(size / maxSize)
      : radius
  // An image without a size takes its square, as a dot takes `radius`.
  const radiusOf = (p: ScatterPoint) =>
    p.image && sizeOf(p) === undefined ? imageSize / 2 : bubble(sizeOf(p))
  const largest = Math.max(
    radius,
    sizes.length ? rMax : 0,
    shown.some((p) => p.image) ? imageSize / 2 : 0,
  )
  const overhang = largest + 2

  const countY = tickCount(yOptions, Math.max(2, Math.round(height / 60)))
  const countX = tickCount(xOptions, Math.max(2, Math.round(width / 80)))
  // With all its series hidden, the chart keeps its axes instead of jumping to 0…1.
  const spanned = visible.length ? shown : all.flat()
  // Where the quadrant lines stand, when they are at values the axes can show.
  const quadrants = options.quadrants === true ? {} : options.quadrants || null
  const crossing = (value: unknown, axis: ValueAxisOptions): number[] => {
    const v = quadrants && finite(value)
    return typeof v === 'number' && plottable(v, axis) ? [v] : []
  }
  const crossX = labels ? [] : crossing(quadrants?.x, xOptions)
  const crossY = crossing(quadrants?.y, yOptions)
  const xDomain = domainOf(
    labels ? [] : [...spanned.map((p) => p.x as number), ...crossX],
    xOptions,
    false,
    countX,
  )
  const yDomain = domainOf([...spanned.map((p) => p.y), ...crossY], yOptions, false, countY)

  const showX = xOptions.show !== false
  const showY = yOptions.show !== false
  // Linear or logarithmic, as each axis asks (see valueScale).
  const ticksOf = (scale: LinearScale, axis: ValueAxisOptions, count: number) =>
    valueTicks(scale, axis, count, axis.format, locale)
  const probeY = ticksOf(valueScale(yDomain, [1, 0], yOptions), yOptions, countY)
  const probeX: Tick[] = labels
    ? labels.map((label) => ({ value: label, position: 0, label }))
    : ticksOf(valueScale(xDomain, [0, 1], xOptions), xOptions, countX)
  const reverse = xOptions.reverse ?? ctx.rtl === true
  const { area, side, range } = axisFrame(ctx, {
    padding: options.padding,
    start: { ticks: showY ? probeY : [], title: yOptions.title },
    corners: true,
    below: {
      ticks: showX ? probeX : [],
      title: xOptions.title,
      backwards: reverse !== (ctx.rtl === true),
      bands: labels?.length || undefined,
    },
    overhang,
  })
  const y = valueScale(yDomain, [area.y + area.height, area.y], yOptions)
  // Pixel of an `x`, and the ticks of its axis: a point stands in the middle of its category.
  let x: (value: number | string) => number
  let allX: Tick[]
  // The scale of a value axis along x: what a line of best fit is drawn on.
  let xScale: LinearScale | undefined
  if (labels) {
    // Equal bands along the range (it runs backwards when reversed).
    const [from, to] = range(reverse)
    const at = (i: number) => from + ((to - from) * (i + 0.5)) / labels.length
    x = (value) => at(index.get(String(value)) as number)
    allX = labels.map((label, i) => ({ value: label, position: at(i), label }))
  } else {
    const scale = valueScale(xDomain, range(reverse), xOptions)
    xScale = scale
    x = (value) => scale(value as number)
    allX = ticksOf(scale, xOptions, countX)
  }
  // Thinned like the ticks of the other charts: on a log axis they crowd at the end of each decade.
  const xTicks = thinTicks(allX, 'bottom', fontSize)
  const yTicks = thinTicks(ticksOf(y, yOptions, countY), 'left', fontSize, 4)

  // Every visible point in pixels, sorted by x for fast nearest-point lookups.
  const placed: Placed[] = []
  all.forEach((points, seriesIndex) => {
    if (isHidden(seriesIndex)) return
    points.forEach((point, index) => {
      placed.push({
        seriesIndex,
        index,
        point,
        cx: x(point.x),
        cy: y(point.y),
        r: radiusOf(point),
      })
    })
  })
  placed.sort((a, b) => a.cx - b.cx)

  const fx = xText(options, locale)
  const fy = formatDetail(yOptions.format, locale)
  const fs = formatNumber(undefined, locale)
  const seen = (p: Placed) => ({
    x: inSight(p.cx, area.x, area.x + area.width),
    y: inSight(p.cy, area.y, area.y + area.height),
  })
  const hitFor = (p: Placed, index: number): Hit => {
    const at = seen(p)
    const series = options.data.series[p.seriesIndex] as ScatterSeries
    const sz = sizeOf(p.point)
    const size = sz === undefined ? '' : ` · ${fs(sz)}`
    const item: HitItem = {
      name: series.name,
      seriesIndex: p.seriesIndex,
      value: p.point.y,
      text: `${fx(p.point.x)}, ${fy(p.point.y)}${size}`,
      x: at.x.at,
      y: at.y.at,
    }
    if (at.x.outside || at.y.outside) item.outside = true
    if (series.color) item.color = series.color
    return {
      index,
      label: p.point.label ?? series.name,
      title: p.point.label ?? '',
      x: at.x.at,
      area,
      items: [item],
      seriesIndex: p.seriesIndex,
      highlight: { kind: 'halo', d: circlePath(round(p.r + 4)), x: p.cx, y: p.cy },
    }
  }

  const interaction: Interaction = {
    count: placed.length,
    hitIndex: (index) => {
      const p = placed[index]
      return p ? hitFor(p, index) : null
    },
    hitTest(px, py) {
      // Binary search the first point within reach on x, then scan the window.
      let lo = 0
      let hi = placed.length
      const reach = HIT_RADIUS + Math.max(largest, rMax)
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if ((placed[mid] as Placed).cx < px - reach) lo = mid + 1
        else hi = mid
      }
      let best = -1
      let bestDistance = Number.POSITIVE_INFINITY
      for (let i = lo; i < placed.length; i++) {
        const p = placed[i] as Placed
        if (p.cx > px + reach) break
        const at = seen(p)
        // Not a point out of sight (the keyboard still walks it).
        if (Math.hypot(p.cx - at.x.at, p.cy - at.y.at) > p.r) continue
        const distance = Math.hypot(p.cx - px, p.cy - py) - p.r
        if (distance > HIT_RADIUS) continue
        // Of bubbles on top of each other the smallest is meant: the large one shows around it.
        const other = placed[best]
        const both = other && distance <= 0 && bestDistance <= 0
        if (both && p.r !== other.r ? p.r < other.r : distance < bestDistance) {
          best = i
          bestDistance = distance
        }
      }
      return best === -1 ? null : hitFor(placed[best] as Placed, best)
    },
  }

  /** One path drawing a dot of `radius` at every point (two arcs each, or the series' shape). */
  const shape = markerShape(options)
  const dotsPath = (dots: readonly ScatterPoint[], slot: number) => {
    if (!dots.length) return null
    const r = round(radius)
    let d = ''
    for (const p of dots) {
      d += shape
        ? shape(slot, x(p.x), y(p.y), r)
        : `M${round(x(p.x) - radius)},${round(y(p.y))}a${r},${r},0,1,0,${2 * r},0a${r},${r},0,1,0,${-2 * r},0`
    }
    return h('path', { key: 'dots', class: ['tc-point tc-dots', shape && 'tc-marker'], d })
  }

  const background = []
  if (yOptions.grid !== false) background.push(grid({ direction: 'y', ticks: yTicks, area }))
  if (xOptions.grid) background.push(grid({ direction: 'x', ticks: xTicks, area }))

  // Dots may reach a little past the plot edges; bubbles are cut at them (like
  // Chart.js), as a big one there would cover the axis labels.
  const clip = plotClip(ctx, area, sizes.length ? 0 : overhang)
  const groups = options.data.series.map(
    (series, seriesIndex) =>
      !isHidden(seriesIndex) &&
      h(
        'g',
        groupAttrs(series, seriesIndex),
        // Plain points share one path per series: thousands of circles would
        // each cost the browser style and layout work. The path keeps its
        // commands while the point count does, so new data morphs. Bubbles
        // stay circles: each is see-through over the others.
        dotsPath(
          (all[seriesIndex] ?? []).filter((p) => sizeOf(p) === undefined && !p.image),
          seriesIndex,
        ),
        all[seriesIndex]?.map((point, i) => {
          const r = round(radiusOf(point))
          const cx = round(x(point.x))
          const cy = round(y(point.y))
          if (point.image)
            return h('image', {
              key: i,
              class: 'tc-point tc-point-image',
              href: point.image,
              x: round(cx - r),
              y: round(cy - r),
              width: 2 * r,
              height: 2 * r,
            })
          return (
            sizeOf(point) !== undefined &&
            h('circle', { key: i, class: 'tc-point tc-bubble', cx, cy, r })
          )
        }),
      ),
  )

  // Lines of best fit, over the points of every series (on value axes only).
  const scale = xScale
  const fits =
    scale && features.trend
      ? options.data.series.flatMap(
          (series, seriesIndex) =>
            (!isHidden(seriesIndex) &&
              series.trend &&
              features.trend?.scatter(
                series,
                seriesIndex,
                all[seriesIndex] ?? [],
                { scale, axis: xOptions },
                { scale: y, axis: yOptions },
              )) ||
            [],
        )
      : []

  // Boxes of the text written in the plot, and of the quadrant lines: no name may overlap one.
  const names: Rect[] = []
  const lineHeight = fontSize * 1.2
  const right = area.x + area.width
  const bottom = area.y + area.height
  let quarters: ChildInput = null
  if (quadrants) {
    const qx = round(crossX.length ? x(crossX[0] as number) : area.x + area.width / 2)
    const qy = round(crossY.length ? y(crossY[0] as number) : area.y + area.height / 2)
    const ends = isRecord(quadrants.labels) ? quadrants.labels : {}
    // A label beside the end of a line: under the line across (over it at the
    // bottom of the plot), after the line down (before it at the end of the plot).
    const label = (side: 'left' | 'right' | 'top' | 'bottom') => {
      // (with `rtl` the chart is mirrored, and so are the sides)
      const mirrored = { left: 'right', right: 'left', top: 'top', bottom: 'bottom' } as const
      const name = text(ends[ctx.rtl ? mirrored[side] : side])
      if (!name) return null
      const w = estimateTextWidth(name, fontSize)
      const across = side === 'left' || side === 'right'
      let end: boolean
      let tx: number
      let cy: number
      if (across) {
        end = side === 'right'
        tx = end ? right - LABEL_GAP : area.x + LABEL_GAP
        const below = qy + LABEL_GAP + lineHeight
        cy = below <= bottom ? below - lineHeight / 2 : qy - LABEL_GAP - lineHeight / 2
      } else {
        end = qx + 2 * LABEL_GAP + w > right
        tx = qx + (end ? -2 : 2) * LABEL_GAP
        cy = side === 'top' ? area.y + lineHeight / 2 : bottom - lineHeight / 2
      }
      names.push({ x: end ? tx - w : tx, y: cy - lineHeight / 2, width: w, height: lineHeight })
      return h(
        'text',
        {
          key: side,
          class: ['tc-quadrant-label', `tc-quadrant-label-${side}`],
          x: round(tx),
          y: round(cy),
          'text-anchor': end ? 'end' : 'start',
          dy: '0.35em',
        },
        name,
      )
    }
    quarters = h(
      'g',
      { key: 'quadrants', class: 'tc-quadrants' },
      h('path', {
        class: 'tc-quadrant-line',
        d: `M${round(area.x)},${qy}H${round(right)}M${qx},${round(area.y)}V${round(bottom)}`,
      }),
      (['left', 'right', 'top', 'bottom'] as const).map(label),
    )
    // The lines are in the way of the points' names too: a name lies on neither.
    names.push(
      { x: area.x, y: qy - 1, width: area.width, height: 2 },
      { x: qx - 1, y: area.y, width: 2, height: area.height },
    )
  }
  // The names of the points, each in the first free place around its point.
  const pointLabels =
    options.pointLabels &&
    placed.map((p, i) => {
      const name = p.point.label
      if (!name) return null
      const w = estimateTextWidth(name, fontSize)
      const away = p.r + LABEL_GAP
      // A label at the plot's edge moves in along it, staying clear of its own point.
      const within = (v: number, from: number, length: number, room: number) =>
        Math.max(from + room / 2, Math.min(v, from + length - room / 2))
      const cx = within(p.cx, area.x, area.width, w)
      const cy = within(p.cy, area.y, area.height, lineHeight)
      const spots: [number, number][] = [
        [cx, p.cy + away + lineHeight / 2],
        [cx, p.cy - away - lineHeight / 2],
        [p.cx + away + w / 2, cy],
        [p.cx - away - w / 2, cy],
      ]
      const spot = spots.find(([cx, cy]) => {
        const box = { x: cx - w / 2, y: cy - lineHeight / 2, width: w, height: lineHeight }
        if (
          box.x < area.x ||
          box.x + w > right ||
          box.y < area.y ||
          box.y + lineHeight > bottom ||
          names.some((other) => overlaps(other, box))
        )
          return false
        // The points are in x order: only those within reach on x can lie under the label.
        const covers = (step: number) => {
          for (let j = i + step; placed[j]; j += step) {
            const o = placed[j] as Placed
            if (Math.abs(o.cx - cx) > w / 2 + largest) break
            if (overlaps(box, { x: o.cx - o.r, y: o.cy - o.r, width: 2 * o.r, height: 2 * o.r }))
              return true
          }
          return false
        }
        if (covers(-1) || covers(1)) return false
        names.push(box)
        return true
      })
      return (
        spot &&
        h(
          'text',
          {
            key: `${p.seriesIndex}-${p.index}`,
            class: 'tc-point-label',
            x: round(spot[0]),
            y: round(spot[1]),
            'text-anchor': 'middle',
            dy: '0.35em',
          },
          name,
        )
      )
    })

  const content = [
    h('defs', null, clip.def),
    background,
    quarters,
    h(
      'g',
      { key: 'series', class: 'tc-series-list', 'clip-path': clip.url },
      groups,
      fits.length > 0 && h('g', { key: 'trends', class: 'tc-trends' }, fits),
    ),
    showY && axis({ position: side, ticks: yTicks, area }),
    showX && axis({ position: 'bottom', ticks: xTicks, area }),
    !!yOptions.title && axisTitle(side, showY ? yTicks : [], area, yOptions.title, fontSize),
    !!xOptions.title && axisTitle('bottom', showX ? xTicks : [], area, xOptions.title, fontSize),
    pointLabels &&
      h('g', { key: 'point-labels', class: 'tc-point-labels', 'aria-hidden': 'true' }, pointLabels),
  ]
  return { content, interaction }
}

function scatterTable(
  options: ScatterModel,
  ctx: TableContext,
  limit: number = Number.POSITIVE_INFINITY,
): DataTable {
  const fx = ctx.plain ? String : xText(options, ctx.locale)
  const fy = numberCell(options.y?.format, ctx)
  const fs = numberCell(undefined, ctx)
  const series = options.data.series
    .map((s, i) => ({ ...s, points: options.points[i] ?? [] }))
    .filter((s) => !ctx.hidden.has(keyOf(s)))
  const withSize = series.some((s) => s.points.some((p) => p.size != null))
  const withLabel = series.some((s) => s.points.some((p) => p.label != null))
  const total = series.reduce((sum, s) => sum + s.points.length, 0)
  let left = limit
  return {
    columns: ['', ...(withLabel ? ['Label'] : []), 'x', 'y', ...(withSize ? ['Size'] : [])],
    total,
    rows: series.flatMap((s) => {
      const take = s.points.slice(0, Math.max(0, left))
      left -= take.length
      return take.map((p) => [
        s.name,
        ...(withLabel ? [p.label ?? ''] : []),
        fx(p.x),
        fy(p.y),
        ...(withSize ? [fs(sizeOf(p))] : []),
      ])
    }),
  }
}

/**
 * Scatter chart: points on two value axes; give points a `size` for a
 * bubble chart (area-proportional radii). With `data.labels` (or a text `x`)
 * the points stand over named categories instead.
 *
 * ```ts
 * new Chart('#el', {
 *   type: scatter,
 *   data: { series: [{ name: 'Cities', points: [{ x: 12, y: 3.4 }, { x: 18, y: 5.1 }] }] },
 * })
 * ```
 */
export const scatter: ChartType<ScatterOptions, ScatterModel> = {
  name: 'scatter',
  prepare,
  clean: cleanData((data) => ({
    ...(isRecord(data) ? data : {}),
    labels: isRecord(data) && Array.isArray(data.labels) ? data.labels.map(text) : undefined,
    series: records(isRecord(data) && data.series, (s) => ({
      ...named(s),
      points: records(s.points, (p) => ({
        ...p,
        x: typeof p.x === 'string' ? p.x : finite(p.x),
        y: finite(p.y),
        size: finite(p.size) ?? undefined,
        label: p.label == null ? undefined : text(p.label),
        image: imageUrl(p.image),
      })).filter((p) => p.x !== null && p.y !== null),
    })),
  })),
  render: renderScatter,
  legend: (options) => legendItems(options.data.series),
  table: scatterTable,
  valueLabels: { format: (options) => options.y?.format },
}
