import type { ChartType, DataTable, LegendItem, RenderContext, TableContext } from '../chart.ts'
import { axis, axisSize, type Tick, thinTicks } from '../components/axis.ts'
import {
  type DateFormat,
  formatDate,
  formatDetail,
  type Locale,
  type NumberFormat,
} from '../format.ts'
import type { Hit, HitItem, Interaction } from '../interaction.ts'
import {
  estimateTextWidth,
  type InsetsInput,
  innerRect,
  insets,
  LINE_HEIGHT,
  round,
} from '../layout.ts'
import { rectPath } from '../shapes/rect.ts'
import { type ClassValue, h, type StyleValue, type VNode } from '../vnode.ts'
import { numberCell } from './cell.ts'
import { cleanData, finite, isRecord, named, records } from './clean.ts'
import { heatScale } from './heat.ts'
import type { Icon } from './icons.ts'
import { toMs } from './moment.ts'
import { keyOf, legendItems } from './named.ts'

/** One day's value. Several entries on the same day add up. */
export interface CalendarEntry {
  /** The day: a `Date`, a timestamp, or text that `Date` reads (`'2026-10-26'`). */
  date: Date | string | number
  /** `null` leaves the day empty (drawn faded, like a day without data). */
  value: number | null
}

/** A kind of activity (commits, reviews …), with its own legend entry. */
export interface CalendarSeries {
  name: string
  values: readonly CalendarEntry[]
  /** Stable identity for keyed updates. Defaults to `name`. */
  id?: string
  /**
   * Custom color of the legend and tooltip swatch. Values that could inject
   * CSS (`;`, quotes, `url()` …) are ignored, so colors from user data are safe.
   */
  color?: string
  /**
   * A small drawing beside the name (a logo, a flag): path data in a 24 × 24
   * box, or `{ viewBox, paths }` with colors. Needs `@tabler/charts/icons` on
   * the core.
   */
  icon?: Icon
  /** Extra classes on the legend entry. */
  class?: ClassValue
  /** Start hidden (toggle it back from the legend). */
  hidden?: boolean
}

export interface CalendarData {
  series: readonly CalendarSeries[]
}

export interface CalendarOptions {
  /** Days and their values, as one list or as several series that add up (the legend filters them). */
  data: CalendarData | readonly CalendarEntry[]
  /** First day shown (at most ten years before `to`). Defaults to the first day in the data, or the start of the `weeks` window. */
  from?: Date | string | number
  /** Last day shown. Defaults to the last day in the data. */
  to?: Date | string | number
  /** Number of week columns ending with the week of `to`, when `from` is not set (e.g. `12`). */
  weeks?: number
  /** First day of the week: `0` Sunday … `6` Saturday. Defaults to `1` (Monday). */
  weekStart?: number
  /** The days of timestamps and `Date`s in UTC instead of local time. */
  utc?: boolean
  /** Value shown as empty. Defaults to the smaller of `0` and the data minimum. */
  min?: number
  /** Value shown with the full color. Defaults to the data maximum. */
  max?: number
  /** Number of shades between empty and the full color (the steps of the scale). Defaults to `4`. */
  levels?: number
  /**
   * A scale through two or more colors (any CSS color, including
   * `var(--tc-…)`) from `min` to `max` in `levels` steps, instead of one hue.
   * `'diverging'` is two hues around a neutral middle, for values with a sign
   * (changes, balances): the middle sits on `mid`, `0` by default, and the
   * two ends are equally far from it unless `min` or `max` is set.
   * Values that could inject CSS are ignored, as for series colors.
   */
  colors?: 'diverging' | readonly string[]
  /** Value placed on the middle color of `colors`. Defaults to `0` for `'diverging'`, else halfway. */
  mid?: number
  /** Space between cells in pixels, drawn as surface. Defaults to `2`. */
  gap?: number
  /** Corner radius of the cells. Defaults to `2`. */
  radius?: number
  /** Format of the values (tooltip, table). */
  format?: NumberFormat
  /** Format of the day in the tooltip and the table, the same in every time zone. Defaults to e.g. "Oct 26, 2026". */
  dateFormat?: DateFormat
  /** Month names above the columns where a month begins. */
  x?: { show?: boolean; format?: (date: Date) => string }
  /** Weekday names on the left. */
  y?: { show?: boolean; format?: (date: Date) => string }
  /**
   * The low-to-high scale below the grid: `false` hides it, an object names
   * its ends (defaults `'Less'` and `'More'`; with `colors`, the values at the ends).
   */
  scale?: boolean | { low?: string; high?: string }
  /** Extra space around the grid, in pixels. */
  padding?: InsetsInput
}

const DAY = 86_400_000
const MONDAY = 1
/** Most days drawn (ten years): a range from junk dates stays finite. */
const MAX_DAYS = 3660

/** A timestamp from a date value, or `null` for anything that is not a date. */
const stamp = (v: unknown, utc: boolean): number | null =>
  typeof v === 'string' || typeof v === 'number' || v instanceof Date
    ? finite(toMs(v as string | number | Date, utc))
    : null

/** Days since the epoch of the calendar day `ms` falls in, in UTC or local time. */
const dayOf = (ms: number, utc: boolean): number => {
  const d = new Date(ms)
  return Math.floor((utc ? ms : Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / DAY)
}

/** The calendar day as a date at UTC midnight (format it with `timeZone: 'UTC'`). */
const dateOf = (day: number): Date => new Date(day * DAY)

/**
 * A formatter of calendar days. `Intl` options read the day in UTC, whatever
 * the time zone of the reader. A function gets a moment in the middle of the
 * day that is on this day both in UTC and in local time, so it may read either.
 */
function dayFormat(format: DateFormat, locale: Locale): (day: number) => string {
  if (typeof format !== 'function') {
    const read = formatDate({ ...format, timeZone: 'UTC' }, locale)
    return (day) => read(day * DAY)
  }
  return (day) => {
    const noon = day * DAY + DAY / 2
    return format(new Date(noon + new Date(noon).getTimezoneOffset() * 30_000))
  }
}

const DATE: DateFormat = { year: 'numeric', month: 'short', day: 'numeric' }

/** Weekday of a day number, `0` Sunday … `6` Saturday (day 0 was a Thursday). */
const weekday = (day: number): number => (((day + 4) % 7) + 7) % 7

/** Series of the data, which may be one plain list of entries. */
const seriesOf = (data: CalendarOptions['data']): readonly CalendarSeries[] =>
  Array.isArray(data)
    ? [{ name: '', values: data as readonly CalendarEntry[] }]
    : (data as CalendarData).series

/** Series with their entries as `[day, value]`, every date valid. */
const cleanCalendar = (data: unknown): unknown => {
  const d = Array.isArray(data)
    ? { series: [{ name: '', values: data }] }
    : isRecord(data)
      ? data
      : {}
  return {
    ...d,
    series: records(d.series, (s) => ({
      ...named(s),
      values: records(s.values, (e) => ({
        // (As it was given: which day text means depends on `utc`.)
        date: stamp(e.date, false) === null ? null : e.date,
        value: finite(e.value),
      })).filter((e) => e.date !== null),
    })),
  }
}

/** A stretch of the range drawn as one grid of weeks: the whole range, or twelve months of it. */
interface Band {
  /** First and last day drawn. */
  start: number
  end: number
  /** The day in the top left corner: the start of `start`'s week. */
  gridStart: number
  columns: number
}

interface Range {
  /** First day drawn, and how many days from it. */
  from: number
  count: number
  bands: Band[]
  /** Columns of the widest band. */
  columns: number
  /** First day of the week, `0` Sunday … `6` Saturday. */
  weekStart: number
  /** Row of a day: its weekday counted from `weekStart`. */
  row(day: number): number
}

/**
 * The days drawn: `from` … `to`, else the data (every series, so hiding one
 * keeps the grid). More than a year (and than 53 weeks) is split into bands
 * of twelve months from the first month, so a fiscal year from April is one band.
 */
function rangeOf(options: CalendarOptions, list: CalendarModel['days']): Range {
  const utc = options.utc === true
  const weekStart = ((Math.floor(finite(options.weekStart) ?? MONDAY) % 7) + 7) % 7
  const row = (day: number) => (weekday(day) - weekStart + 7) % 7
  let first = Number.POSITIVE_INFINITY
  let last = Number.NEGATIVE_INFINITY
  for (const days of list)
    for (const day of days.keys()) {
      if (day < first) first = day
      if (day > last) last = day
    }
  const toStamp = stamp(options.to, utc)
  const fromStamp = stamp(options.from, utc)
  const to = toStamp !== null ? dayOf(toStamp, utc) : last
  const weeks = finite(options.weeks)
  let from =
    fromStamp !== null
      ? dayOf(fromStamp, utc)
      : weeks !== null && weeks > 0 && Number.isFinite(to)
        ? to - row(to) - (Math.min(MAX_DAYS / 7, Math.floor(weeks)) - 1) * 7
        : first
  if (to - from >= MAX_DAYS) from = to - MAX_DAYS + 1
  const count = Number.isFinite(from) && Number.isFinite(to) && to >= from ? to - from + 1 : 0
  const bands: Band[] = []
  if (count) {
    const d = dateOf(from)
    const y = d.getUTCFullYear()
    const m = d.getUTCMonth()
    /** The first day of the month `months` after the range's first month. */
    const monthStart = (months: number) => Math.floor(Date.UTC(y, m + months, 1) / DAY)
    // A year or less (up to the same date a year on) is one band, and so are
    // 53 weeks: the last year of a contribution graph.
    const single =
      to < Math.floor(Date.UTC(y + 1, m, d.getUTCDate()) / DAY) ||
      to + (6 - row(to)) - (from - row(from)) < 53 * 7
    for (let start = from, k = 1; start <= to; k++) {
      const end = single ? to : Math.min(to, monthStart(k * 12) - 1)
      const gridStart = start - row(start)
      bands.push({ start, end, gridStart, columns: (end + (6 - row(end)) - gridStart + 1) / 7 })
      start = end + 1
    }
  }
  return {
    from,
    count,
    bands,
    columns: bands.reduce((max, band) => Math.max(max, band.columns), 0),
    weekStart,
    row,
  }
}

/** The chart model: the days drawn, and what each series has on them. */
interface CalendarModel extends CalendarOptions {
  series: readonly CalendarSeries[]
  /**
   * The value of every day with an entry, for each series; entries on one day
   * add up. Days out of the range are not there: they take no part in the
   * colors or the table.
   */
  days: Map<number, number | null>[]
  range: Range
}

function prepare(options: CalendarOptions): CalendarModel {
  const utc = options.utc === true
  const series = seriesOf(options.data)
  const days = series.map((s) => {
    const values = new Map<number, number | null>()
    for (const e of s.values) {
      const ms = stamp(e.date, utc)
      if (ms === null) continue
      const day = dayOf(ms, utc)
      values.set(day, add(values.get(day), finite(e.value)))
    }
    return values
  })
  const range = rangeOf(options, days)
  for (const values of days)
    for (const day of values.keys())
      if (day < range.from || day >= range.from + range.count) values.delete(day)
  return { ...options, series, days, range }
}

/** Adds a value to the sum of a day, which is `null` while it has none. */
const add = (sum: number | null | undefined, value: number | null): number | null =>
  value === null ? (sum ?? null) : (sum ?? 0) + value

/** Space between two bands, in pixels. */
const BAND_GAP = 10

function renderCalendar(options: CalendarModel, ctx: RenderContext) {
  const { width, height, fontSize, locale } = ctx
  const { radius = 2, series } = options
  const levels = Math.min(64, Math.max(1, Math.floor(finite(options.levels) ?? 4)))
  const visible = series.filter((s) => !ctx.hidden.has(keyOf(s)))
  const detail = formatDetail(options.format, locale)
  const title = dayFormat(options.dateFormat ?? DATE, locale)
  const month = dayFormat(options.x?.format ?? { month: 'short' }, locale)
  const dayName = dayFormat(options.y?.format ?? { weekday: 'short' }, locale)
  const year = dayFormat({ year: 'numeric' }, locale)
  const shortYear = dayFormat({ year: '2-digit' }, locale)

  // Values by day, per series and in total (the shade), over the visible series.
  const totals = new Map<number, number | null>()
  const byDay = options.days.filter((_, i) => visible.includes(series[i] as CalendarSeries))
  for (const days of byDay) for (const [day, v] of days) totals.set(day, add(totals.get(day), v))

  const { from, count, bands, columns, weekStart, row } = options.range

  // Shades: `levels` steps from empty (at or below `min`) to the full color (at `max`).
  let dataMin = 0
  let dataMax = 0
  for (const v of totals.values()) {
    if (v === null) continue
    if (v < dataMin) dataMin = v
    if (v > dataMax) dataMax = v
  }
  // A color scale instead of one hue: `levels` steps through its colors.
  const { lo, hi, stops, position, paint } = heatScale(options, [dataMin, dataMax], 0)
  const level = (v: number) =>
    stops
      ? Math.round(position(v) * levels)
      : v <= lo
        ? 0
        : Math.min(levels, Math.ceil(position(v) * levels) || levels)
  const shade = (step: number): StyleValue => paint(step / levels).style

  // Margins: weekday names on the left, months on top, the scale below.
  const pad = insets(options.padding, 0)
  const showX = options.x?.show !== false && count > 0
  const showY = options.y?.show !== false && count > 0
  const scale = options.scale !== false && count > 0
  const scaleText = typeof options.scale === 'object' ? options.scale : {}
  const low = scaleText.low ?? (stops ? detail(lo) : 'Less')
  const high = scaleText.high ?? (stops ? detail(hi) : 'More')
  // Day 3 (4 January 1970) was a Sunday: the row's weekday, on a date of that weekday.
  const rowLabels = Array.from({ length: 7 }, (_, r) => dayName(3 + ((weekStart + r) % 7)))
  const left = showY
    ? axisSize(
        'left',
        rowLabels.map((label, r) => ({ value: r, position: 0, label })),
        fontSize,
      )
    : 0
  const top = showX ? axisSize('top', [{ value: 0, position: 0, label: 'M' }], fontSize) : 0
  // Bands are named by their years, in the corner over the weekday names.
  const multi = bands.length > 1
  const bandLabels = bands.map((band) => {
    const { start, end } = band
    return dateOf(start).getUTCFullYear() === dateOf(end).getUTCFullYear()
      ? year(start)
      : `${year(start)}–${shortYear(end)}`
  })
  const named = multi && showX
  const yearWidth = named
    ? Math.ceil(bandLabels.reduce((max, l) => Math.max(max, estimateTextWidth(l, fontSize)), 0)) + 8
    : 0
  const scaleHeight = scale ? Math.ceil(fontSize * LINE_HEIGHT) + 6 : 0
  const area = innerRect(width, height, {
    top: pad.top,
    right: pad.right,
    bottom: pad.bottom + scaleHeight,
    left: pad.left + Math.max(left, yearWidth),
  })
  // Square cells, as large as the columns and the seven rows of every band allow.
  const n = bands.length
  const room = area.height - n * top - (n - 1) * BAND_GAP
  const step = columns ? Math.max(0, Math.min(area.width / columns, room / (7 * n))) : 0
  // (On a phone the days are a few pixels: the gap is at most a quarter of one.)
  const gap = Math.max(0, Math.min(finite(options.gap) ?? 2, step / 4))
  const cell = Math.max(0, step - gap)
  /** Top of the cells of band `k`, below its month names. */
  const bandY = (k: number) => area.y + k * (top + step * 7 + BAND_GAP) + top
  const cellX = (c: number) => area.x + c * step + gap / 2
  const grid = {
    x: area.x,
    y: area.y,
    width: step * columns,
    height: n ? bandY(n - 1) + step * 7 - area.y : 0,
  }
  /** Band, column and row of a day of the range. */
  const place = (day: number) => {
    const k = Math.max(
      0,
      bands.findIndex((band) => day <= band.end),
    )
    const c = Math.floor((day - (bands[k] as Band).gridStart) / 7)
    return { x: cellX(c), y: bandY(k) + row(day) * step + gap / 2 }
  }

  const hitAt = (i: number, seriesIndex?: number): Hit | null => {
    if (i < 0 || i >= count) return null
    const day = from + i
    const at = place(day)
    const x = at.x + cell / 2
    const y = at.y + cell / 2
    const box = { x: at.x, y: at.y, width: cell, height: cell }
    const items: HitItem[] = visible.map((s, k) => {
      const v = byDay[k]?.get(day) ?? null
      return {
        // Several series share the cell, which shows their sum.
        ...(visible.length > 1 ? { marked: k ? null : (totals.get(day) ?? null), entry: '' } : {}),
        name: s.name,
        seriesIndex: series.indexOf(s),
        value: v,
        text: v === null ? '–' : detail(v),
        x,
        y,
        box,
        color: s.color,
      }
    })
    return {
      index: i,
      label: dateOf(day).toISOString().slice(0, 10),
      title: title(day),
      x,
      area: grid,
      items,
      // (A series hidden from the legend is not one to point at.)
      seriesIndex: items.some((item) => item.seriesIndex === seriesIndex) ? seriesIndex : undefined,
      highlight: {
        kind: 'halo',
        d: rectPath(box.x - 2, box.y - 2, cell + 4, cell + 4, radius + 2),
      },
    }
  }

  const interaction: Interaction = {
    count,
    // Arrow keys walk the grid: left and right by a week, up and down by a day.
    rows: 7,
    hitIndex: hitAt,
    hitTest(px, py) {
      if (!step || px < grid.x) return null
      const c = Math.floor((px - grid.x) / step)
      for (let k = 0; k < n; k++) {
        const band = bands[k] as Band
        const r = Math.floor((py - bandY(k)) / step)
        if (py < bandY(k) || r > 6 || c >= band.columns) continue
        const day = band.gridStart + c * 7 + r
        return day < band.start || day > band.end ? null : hitAt(day - from)
      }
      return null
    },
  }

  const cells: VNode[] = []
  for (let day = from; day < from + count; day++) {
    const v = totals.get(day) ?? null
    const at = place(day)
    cells.push(
      h('rect', {
        key: day,
        class: ['tc-cell', v === null && 'tc-cell-empty'],
        x: round(at.x),
        y: round(at.y),
        width: round(cell),
        height: round(cell),
        rx: round(Math.min(radius, cell / 2)),
        style: v === null ? undefined : shade(level(v)),
      }),
    )
  }

  // A month is named over the first column whose week starts in it (the
  // first column by the band's first day, which may be later in its week).
  const axes = bands.map((band, k) => {
    const months: Tick[] = []
    for (let c = 0; c < band.columns; c++) {
      const start = Math.max(band.start, band.gridStart + c * 7)
      const m = dateOf(start).getUTCMonth()
      if (c === 0 || m !== dateOf(Math.max(band.start, start - 7)).getUTCMonth()) {
        months.push({
          value: start,
          position: area.x + c * step + step / 2,
          label: month(start),
        })
      }
    }
    const weekdays: Tick[] = rowLabels.map((label, r) => ({
      value: r,
      position: bandY(k) + r * step + step / 2,
      label,
    }))
    const rect = { x: area.x, y: bandY(k), width: step * band.columns, height: step * 7 }
    return h(
      'g',
      { key: `band-${band.start}`, class: 'tc-calendar-band' },
      showX && axis({ position: 'top', ticks: thinTicks(months, 'top', fontSize), area: rect }),
      showY && axis({ position: 'left', ticks: thinTicks(weekdays, 'left', fontSize), area: rect }),
      named &&
        h(
          'text',
          {
            class: 'tc-tick-label tc-calendar-year',
            x: round(area.x - 8),
            y: round(bandY(k) - 8),
            'text-anchor': 'end',
            'aria-hidden': 'true',
          },
          bandLabels[k],
        ),
    )
  })

  // The scale, right-aligned below the grid: "Less", one swatch per shade, "More".
  const swatch = Math.min(cell, fontSize)
  const scaleY = grid.y + grid.height + 6 + swatch / 2
  const lowWidth = estimateTextWidth(low, fontSize)
  const highWidth = estimateTextWidth(high, fontSize)
  const swatches = levels + 1
  const scaleWidth = lowWidth + 6 + swatches * (swatch + gap) + 6 + highWidth
  const scaleX = Math.max(area.x, area.x + grid.width - scaleWidth)

  const content = [
    h('g', { key: 'cells', class: 'tc-calendar-cells' }, cells),
    axes,
    scale &&
      h(
        'g',
        { key: 'scale', class: 'tc-calendar-scale', 'aria-hidden': 'true' },
        h(
          'text',
          { class: 'tc-tick-label', x: round(scaleX), y: round(scaleY), dy: '0.32em' },
          low,
        ),
        Array.from({ length: swatches }, (_, k) =>
          h('rect', {
            key: k,
            class: 'tc-cell',
            x: round(scaleX + lowWidth + 6 + k * (swatch + gap)),
            y: round(scaleY - swatch / 2),
            width: round(swatch),
            height: round(swatch),
            rx: round(Math.min(radius, swatch / 2)),
            style: shade(k),
          }),
        ),
        h(
          'text',
          {
            class: 'tc-tick-label',
            x: round(scaleX + lowWidth + 6 + swatches * (swatch + gap) + 6),
            y: round(scaleY),
            dy: '0.32em',
          },
          high,
        ),
      ),
  ]
  return { content, interaction }
}

/**
 * Size of the grid with its names and scale at the size of a contribution
 * graph (13 pixel days, 12 pixel text): `fixed` is the part of the height
 * that stays as the days shrink (the month names, the scale).
 */
function naturalSize(options: CalendarModel) {
  const { bands, columns } = options.range
  const n = bands.length
  if (!n) return undefined
  const top = options.x?.show === false ? 0 : 23
  const left = options.y?.show === false ? 0 : 36
  const fixed = n * top + (n - 1) * BAND_GAP + (options.scale === false ? 0 : 21)
  return {
    left,
    fixed,
    rows: 7 * n,
    columns,
    width: left + columns * 13,
    height: fixed + n * 7 * 13,
  }
}

/**
 * Height at a width: a year is a low strip of small squares instead of
 * filling a chart half as tall as wide. Narrower than the contribution graph
 * (a phone), the names and the scale keep their size, so the proportions
 * alone would leave the days no room.
 */
function heightOf(options: CalendarModel, width: number): number | undefined {
  const size = naturalSize(options)
  if (!size) return undefined
  // (A few weeks alone would be taller than wide: not below the usual 2.)
  if (width >= size.width) return width / Math.max(2, round(size.width / size.height))
  const days = (Math.max(0, width - size.left) / size.columns) * size.rows
  // (Not taller than the usual half of the width, which a few weeks alone get.)
  return Math.min(width / 2, size.fixed + days)
}

/** Legend: the series (kinds of activity), when the data has them. */
const calendarLegend = (options: CalendarOptions): LegendItem[] =>
  Array.isArray(options.data) ? [] : legendItems(seriesOf(options.data))

/** Table: one row per day of the range with an entry, one column per visible series. */
function calendarTable(options: CalendarModel, ctx: TableContext, limit: number): DataTable {
  const shown = options.series.flatMap((s, i) =>
    ctx.hidden.has(keyOf(s)) ? [] : { name: s.name, days: options.days[i] },
  )
  const value = numberCell(options.format, ctx)
  const read = dayFormat(options.dateFormat ?? DATE, ctx.locale)
  // Every day with an entry, in order (the grid's blank days say nothing).
  const sorted = [...new Set(shown.flatMap((s) => [...(s.days?.keys() ?? [])]))].sort(
    (a, b) => a - b,
  )
  const plain = ctx.plain?.dates(
    sorted.map((day) => day * DAY),
    true,
  )
  return {
    columns: ['', ...shown.map((s) => s.name)],
    total: sorted.length,
    rows: sorted
      .slice(0, limit)
      .map((day) => [
        plain ? plain(day * DAY) : read(day),
        ...shown.map((s) => value(s.days?.get(day))),
      ]),
  }
}

/**
 * Calendar: a contribution-style heatmap of days, one column per week and
 * one row per weekday, shaded in `levels` steps of one hue by the day's
 * value (`--tc-heat-color`), with month and weekday names and a low-to-high
 * scale; `colors` shades through a scale of colors instead, `'diverging'`
 * for values with a sign. Several series add up per day and the legend filters them.
 *
 * ```ts
 * new Chart('#el', {
 *   type: calendar,
 *   data: [{ date: '2026-10-26', value: 3 }, { date: '2026-10-27', value: 0 }],
 *   weeks: 12,
 * })
 * ```
 */
export const calendar: ChartType<CalendarOptions, CalendarModel> = {
  name: 'calendar',
  prepare,
  clean: cleanData(cleanCalendar),
  render: renderCalendar,
  height: heightOf,
  legend: calendarLegend,
  colors: () => 'value',
  table: calendarTable,
  valueLabels: { marks: 'cell', format: (options) => options.format },
}
