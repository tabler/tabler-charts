import type { DataTable } from '../a11y.ts'
import type { ChartType, RenderContext, RenderResult, TableContext } from '../chart.ts'
import { formatDetail, formatNumber, type NumberFormat } from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import { type InsetsInput, insets, LINE_HEIGHT, round } from '../layout.ts'
import { linePath, type Point } from '../shapes/path.ts'
import { h } from '../vnode.ts'
import {
  type CartesianOptions,
  type CategoryAxisOptions,
  cartesianLayout,
  type Label,
  labelFormatter,
  markerShape,
  plottable,
  pointMark,
  resolveLabels,
  type Series,
  seenMark,
  seriesAttrs,
  seriesKey,
  shapedClass,
  type ValueAxisOptions,
} from './cartesian.ts'
import { numberCell } from './cell.ts'
import { cleanData, cleanSeries, finite, list } from './clean.ts'
import {
  type EndLabelText,
  endLabelLayer,
  endLabelRoom,
  type PlacedEndLabel,
  placeEndLabels,
} from './end-labels.ts'
import { legendItems } from './named.ts'

/** One line of a slope chart, with a value per label. `null` values are gaps. */
export type SlopeSeries = Pick<
  Series,
  'name' | 'values' | 'id' | 'color' | 'icon' | 'dash' | 'width' | 'class' | 'hidden'
>

export interface SlopeChangeOptions {
  /** Write the change as a share of the first value. Defaults to `false`: in the unit of the values. */
  percent?: boolean
  /** Format of the size of the change, which is written without its sign. Defaults to `y.format`, or a percentage. */
  format?: NumberFormat
  /** Name of the change in the tooltip and the table. Defaults to `'Change'`. */
  name?: string
}

export interface SlopeOptions {
  /**
   * The moments to compare (`labels`, two as a rule, three or four at most)
   * and a line per series, with a value for each of them.
   */
  data: { labels?: readonly Label[]; series: readonly SlopeSeries[] }
  /**
   * Write how much each line changed, from its first value to its last, after
   * its name (`▲ 7`, in `--tc-up-color`, or `▼ 5`, in `--tc-negative-color`),
   * in the tooltip and in the table. Defaults to `false`.
   */
  change?: boolean | SlopeChangeOptions
  /**
   * The lines that matter, by name or `id`: the others step back
   * (`--tc-slope-muted-opacity`) and keep their colors and places.
   */
  highlight?: string | readonly string[]
  /** Dot radius in pixels; `0` draws no dots. Defaults to `4`. */
  pointRadius?: number
  /** The labels of the moments, below the lines. */
  x?: Pick<CategoryAxisOptions, 'show' | 'format' | 'utc' | 'reverse'>
  /** The scale of the values. It has no axis: the values stand at the ends of the lines. */
  y?: Pick<ValueAxisOptions, 'min' | 'max' | 'scale' | 'format'>
  /** Extra space around the plot area, in pixels. */
  padding?: InsetsInput
}

/** How far from a line, in pixels, the pointer still picks it. */
const REACH = 24

/** How a line changed: the size, with an arrow for its label and with a sign for reading. */
interface Change {
  value: number
  direction: 'up' | 'down' | 'flat'
  label: string
  text: string
}

const changeOptions = ({ change }: SlopeOptions): SlopeChangeOptions | null =>
  change ? (typeof change === 'object' ? change : {}) : null

/** Reads the change of a line, or `null` when there is none to tell. */
function changeReader(
  options: SlopeOptions,
  ctx: Pick<RenderContext, 'locale'>,
): (series: SlopeSeries) => Change | null {
  const own = changeOptions(options)
  if (!own) return () => null
  const percent = own.percent === true
  const write = own.format
    ? formatNumber(own.format, ctx.locale)
    : percent
      ? formatNumber({ style: 'percent', maximumFractionDigits: 1 }, ctx.locale)
      : formatDetail(options.y?.format, ctx.locale)
  return ({ values }) => {
    const seen = values.filter((v): v is number => plottable(v, options.y))
    const first = seen[0]
    const last = seen[seen.length - 1]
    if (seen.length < 2 || first === undefined || last === undefined) return null
    // (Without the noise of subtracting floats: 0.3 - 0.1 is 0.2.)
    const value = finite(Number(((last - first) / (percent ? Math.abs(first) : 1)).toPrecision(12)))
    if (value === null) return null
    const size = write(Math.abs(value))
    // A change that rounds to nothing is flat, whatever its sign.
    const direction = size === write(0) ? 'flat' : value > 0 ? 'up' : 'down'
    const [arrow, sign] = { up: ['▲ ', '+'], down: ['▼ ', '−'], flat: ['', ''] }[direction]
    return { value, direction, label: arrow + size, text: sign + size }
  }
}

/** The lines on the shared axes: no value axis, and a vertical line at each moment. */
function asCartesian({ data, x, y, padding }: SlopeOptions): CartesianOptions {
  return {
    data: {
      ...(data.labels ? { labels: data.labels } : {}),
      // (Only what a slope chart knows: no second axis, no trend lines.)
      series: data.series.map(
        ({ name, values, id, color, icon, dash, width, class: cls, hidden }) => ({
          name,
          values,
          ...(id === undefined ? {} : { id }),
          ...(color === undefined ? {} : { color }),
          ...(icon === undefined ? {} : { icon }),
          ...(dash === undefined ? {} : { dash }),
          ...(width === undefined ? {} : { width }),
          ...(hidden === undefined ? {} : { hidden }),
          class: cls,
        }),
      ),
    },
    x: { ...x, grid: true },
    y: { ...y, show: false, grid: false, nice: false },
    ...(padding === undefined ? {} : { padding }),
  }
}

/** Distance from a point to the segment between two others. */
function distance(
  px: number,
  py: number,
  [ax, ay]: readonly [number, number],
  [bx, by]: readonly [number, number],
): number {
  const dx = bx - ax
  const dy = by - ay
  const length = dx * dx + dy * dy
  const t = length ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / length)) : 0
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

function renderSlope(options: SlopeOptions, ctx: RenderContext): RenderResult {
  const { fontSize, locale } = ctx
  const radius = Math.max(0, finite(options.pointRadius) ?? 4)
  const overhang = Math.max(2, radius + 2)
  const cartesian = asCartesian(options)
  const { series } = cartesian.data
  const { highlight } = options
  const picked = new Set<unknown>(typeof highlight === 'string' ? [highlight] : list(highlight))
  // Names that no line has highlight nothing, and mute nothing.
  const isPicked = (s: Series) => picked.has(s.name) || picked.has(s.id)
  const some = series.some(isPicked)
  const classOf = (s: Series) => some && !isPicked(s) && 'tc-slope-muted'

  const write = formatDetail(options.y?.format, locale)
  const changeOf = changeReader(options, ctx)
  const drawn = series.flatMap((s, index) => {
    const has = s.values.some((v) => plottable(v, options.y))
    return has && !ctx.hidden.has(seriesKey(s)) ? [{ s, index, change: changeOf(s) }] : []
  })

  // The first value stands before its line, the last one after it with the name.
  const texts = drawn.map(({ s, index, change }) => {
    const base = { index, key: seriesKey(s), color: s.color, class: classOf(s) }
    const last = s.values.filter((v): v is number => plottable(v, options.y)).pop() as number
    const first = s.values[0]
    const end: EndLabelText = { ...base, name: s.name, value: write(last) }
    if (s.icon) end.icon = s.icon
    if (change) end.change = { text: change.label, direction: change.direction }
    const start: EndLabelText | null = plottable(first, options.y)
      ? { ...base, name: '', value: write(first) }
      : null
    return { start, end }
  })
  const starts = texts.flatMap((text) => text.start ?? [])
  const ends = texts.map((text) => text.end)
  const reverse = options.x?.reverse ?? ctx.rtl === true
  const pad = insets(options.padding)
  const before = endLabelRoom(starts, fontSize)
  const after = endLabelRoom(ends, fontSize)
  const layout = cartesianLayout(
    {
      ...cartesian,
      padding: {
        ...pad,
        // Half a line for a value at the top of the plot, past what the dots take.
        top: pad.top + Math.max(0, Math.ceil((fontSize * LINE_HEIGHT) / 2) - overhang),
        left: pad.left + (reverse ? after : before),
        right: pad.right + (reverse ? before : after),
      },
    },
    ctx,
    { scale: 'point', zero: false, overhang },
  )
  const { area, labels, x, y } = layout

  const lines = drawn.map((line) => {
    const points: Point[] = labels.map((_, i) => {
      const v = line.s.values[i]
      return plottable(v, options.y) ? [x.at(i), y(v)] : null
    })
    const seen = points.filter((p): p is readonly [number, number] => p !== null)
    return { ...line, points, seen, d: linePath(points, { curve: 'linear' }) }
  })
  const pointsAt = (end: boolean) =>
    new Map(lines.map((l) => [l.index, (end ? l.seen[l.seen.length - 1] : l.points[0]) ?? null]))
  const place = (list: readonly EndLabelText[], end: boolean): PlacedEndLabel[] => {
    const at = pointsAt(end)
    return placeEndLabels(
      list.map((text) => ({ ...text, point: at.get(text.index) ?? null })),
      area,
      fontSize,
    )
  }
  const startLabels = place(starts, false)
  const endLabels = place(ends, true)

  const formatLabel = labelFormatter(cartesian, ctx)
  const changeName = changeOptions(options)?.name ?? 'Change'
  const hitFor = (position: number, at?: number): Hit | null => {
    const line = lines[position]
    if (!line) return null
    const { s, index, points, change } = line
    const own = s.color ? { color: s.color } : {}
    // One row per moment, all of the same line.
    const items: HitItem[] = labels.map((label, i) => {
      const point = points[i]
      const value = point ? (s.values[i] as number) : null
      return {
        name: formatLabel(label, i),
        seriesIndex: index,
        ...own,
        value,
        text: value === null ? '–' : write(value),
        ...(point
          ? seenMark({ x: point[0], y: point[1] }, y.range, false)
          : { x: x.at(i), y: null }),
      }
    })
    const last = line.seen[line.seen.length - 1]
    if (change) {
      items.push({
        name: changeName,
        seriesIndex: index,
        ...own,
        value: change.value,
        text: change.text,
        x: last?.[0] ?? area.x,
        y: null,
      })
    }
    return {
      index: position,
      label: seriesKey(s),
      title: s.name,
      x: at ?? line.seen[0]?.[0] ?? area.x,
      area,
      items,
      seriesIndex: index,
      highlight: { kind: 'line', d: line.d, clip: layout.clip.url },
    }
  }

  const right = area.x + area.width
  /** How far the pointer is from a line; past the ends of the lines, from its label. */
  const away = (line: (typeof lines)[number], px: number, py: number): number => {
    if (px < area.x - overhang || px > right + overhang) {
      const side = px < area.x === reverse ? endLabels : startLabels
      const label = side.find((l) => l.index === line.index)
      const off = label ? Math.abs(label.y - py) : Number.POSITIVE_INFINITY
      return off <= (fontSize * LINE_HEIGHT) / 2 + 1 ? off : Number.POSITIVE_INFINITY
    }
    let least = Number.POSITIVE_INFINITY
    line.points.forEach((b, i) => {
      if (!b) return
      least = Math.min(least, distance(px, py, line.points[i - 1] ?? b, b))
    })
    return least
  }
  const interaction: Interaction = {
    count: lines.length,
    // The arrows walk the lines, whichever way they point.
    rows: 1,
    hitIndex: (position) => hitFor(position),
    hitTest(px, py) {
      if (px < 0 || px > ctx.width || py < area.y - REACH || py > area.y + area.height + REACH)
        return null
      let nearest = -1
      let least = REACH
      lines.forEach((line, position) => {
        const off = away(line, px, py)
        if (off < least) {
          least = off
          nearest = position
        }
      })
      return nearest < 0 ? null : hitFor(nearest, Math.min(right, Math.max(area.x, px)))
    },
  }

  const shape = markerShape(options)
  const content = [
    h('defs', { key: 'defs' }, layout.clip.def),
    layout.background,
    h(
      'g',
      {
        key: 'series',
        class: ['tc-series-list tc-slope-lines', shapedClass(options)],
        'clip-path': layout.clip.url,
      },
      lines.map(({ s, index, seen, d }) =>
        h(
          'g',
          seriesAttrs({ ...s, class: [s.class, classOf(s)] }, index),
          h('path', { key: 'line', class: 'tc-line', d }),
          radius > 0 &&
            h(
              'g',
              { key: 'points', class: 'tc-points' },
              seen.map(([cx, cy]) =>
                pointMark(shape, index, cx, 'tc-point', round(cx), round(cy), radius),
              ),
            ),
        ),
      ),
    ),
    layout.foreground,
    endLabelLayer(startLabels, area, !reverse, fontSize, overhang, 'start-labels'),
    endLabelLayer(endLabels, area, reverse, fontSize, overhang),
  ]
  return { content, interaction }
}

/** The data as a table: a row per line, a column per moment. */
function slopeTable(options: SlopeOptions, ctx: TableContext, limit: number): DataTable {
  const cartesian = asCartesian(options)
  const cell = numberCell(options.y?.format, ctx)
  const label = labelFormatter(cartesian, ctx)
  const labels = resolveLabels(cartesian.data)
  const own = changeOptions(options)
  const changeOf = changeReader(options, ctx)
  const shown = options.data.series.filter((s) => !ctx.hidden.has(seriesKey(s)))
  return {
    columns: ['', ...labels.map(label), ...(own ? [own.name ?? 'Change'] : [])],
    total: shown.length,
    rows: shown.slice(0, limit).map((s) => {
      const change = own && changeOf(s)
      return [
        s.name,
        ...labels.map((_, i) => cell(s.values[i])),
        ...(own ? [ctx.plain ? String(change?.value ?? '') : (change?.text ?? '–')] : []),
      ]
    }),
  }
}

/**
 * Slope chart: two moments side by side (or three, or four), and a straight
 * line per series between its values there, so the directions and the
 * crossings tell what changed. The values stand at the ends of the lines, the
 * name after the last one, moved apart where lines end close together: there
 * is no value axis, and no legend unless `legend` asks for it.
 *
 * ```ts
 * new Chart('#el', {
 *   type: slope,
 *   data: {
 *     labels: ['2019', '2024'],
 *     series: [
 *       { name: 'Search', values: [58, 65] },
 *       { name: 'Email', values: [22, 14] },
 *     ],
 *   },
 *   change: true,
 * })
 * ```
 */
export const slope: ChartType<SlopeOptions> = {
  name: 'slope',
  clean: cleanData(cleanSeries),
  render: renderSlope,
  showLegend: false,
  legend: ({ data }) => legendItems(data.series),
  table: slopeTable,
  // The values are written at the ends of the lines already.
  valueLabels: { own: () => true },
}
