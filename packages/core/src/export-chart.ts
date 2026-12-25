/**
 * Export a rendered chart as a standalone SVG or an image, or its data as CSV
 * (`exportSVG()`, `exportImage()`, `exportCSV()`, `downloadChart()` of
 * `@tabler/charts/export`).
 *
 * Charts are styled by CSS, so the export copies the computed styles of
 * every mark into the SVG: the file looks the same anywhere, without the
 * stylesheet or the page's custom properties. Browser only.
 *
 * Kept free of side effects, so `@tabler/charts` can re-export the functions
 * without carrying them into every bundle: the `/export` entry registers the
 * `download` menu's saver on top.
 */
import { type Chart, chartModel, chartOf, type TableContext } from './chart.ts'
import { type CartesianOptions, seriesTable } from './charts/cartesian.ts'
import { round } from './layout.ts'
import { withPlainColors } from './plain-color.ts'
import { atRest } from './render/tween.ts'
import { swatchSVG } from './swatch.ts'

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface ExportOptions {
  /**
   * Background color, `'auto'` for the chart's surface (`--tc-surface`), or
   * `false` for none (transparent). Defaults to `'auto'`.
   */
  background?: string | false
  /** Draw the legend into the image, as the page shows it. Defaults to `true`. */
  legend?: boolean
}

export interface ImageOptions extends ExportOptions {
  /** Image type. Defaults to `'image/png'`. */
  type?: 'image/png' | 'image/jpeg' | 'image/webp'
  /** Pixels per chart pixel. Defaults to `2`. */
  scale?: number
  /** Quality of lossy types, `0…1`. */
  quality?: number
}

export interface CSVOptions {
  /** Separator of the values. Defaults to `','`. */
  delimiter?: string
}

export interface DownloadOptions extends ImageOptions, CSVOptions {
  /** File name without the extension. Defaults to the chart's title, or `chart`. */
  filename?: string
  /** File format. Defaults to `'png'`. */
  format?: 'svg' | 'png' | 'jpeg' | 'webp' | 'csv'
}

/** A chart, its container, or its root `<svg>`. */
export type ExportTarget = Chart<object> | Element

/** Properties copied from the computed style, with the values they can be left out at. */
const SHAPE: Record<string, string> = {
  fill: 'rgb(0, 0, 0)',
  'fill-opacity': '1',
  stroke: 'none',
  'stroke-width': '1px',
  'stroke-opacity': '1',
  'stroke-dasharray': 'none',
  'stroke-dashoffset': '0px',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'paint-order': 'normal',
  'shape-rendering': 'auto',
  'vector-effect': 'none',
  opacity: '1',
  visibility: 'visible',
}
const TEXT: Record<string, string> = {
  ...SHAPE,
  'font-family': '',
  'font-size': '',
  'font-weight': '400',
  'font-style': 'normal',
  'font-variant-numeric': 'normal',
  'letter-spacing': 'normal',
}
const STOP: Record<string, string> = { 'stop-color': '', 'stop-opacity': '1' }
const GROUP: Record<string, string> = { opacity: '1' }
const SHAPES = new Set(['path', 'line', 'rect', 'circle', 'ellipse', 'polygon', 'polyline'])

function rootOf(target: ExportTarget): SVGSVGElement {
  const el = 'element' in target && !(target instanceof Element) ? target.element : target
  const svg = el.localName === 'svg' ? el : el.querySelector(':scope > svg.tc-chart')
  if (!svg) throw new Error('@tabler/charts: no rendered chart to export.')
  return svg as SVGSVGElement
}

/** A computed transform as an SVG `transform` attribute, around its origin. */
function transformOf(style: CSSStyleDeclaration): string | undefined {
  const value = style.transform
  if (!value || value === 'none') return undefined
  // Browsers report a matrix; SVG takes the same functions without units.
  const svg = value.replace(/px/g, '')
  if (svg.startsWith('translate')) return svg
  const [ox = 0, oy = 0] = (style.transformOrigin || '0 0').split(' ').map(Number.parseFloat)
  return ox || oy ? `translate(${ox} ${oy}) ${svg} translate(${-ox} ${-oy})` : svg
}

/** Says a color as any program reads it (see `withPlainColors`). */
type Plain = (color: string) => string

/** Copy the computed look of `live` onto its clone, recursively. */
function inline(live: Element, copy: Element, plain: Plain): boolean {
  const style = getComputedStyle(live)
  if (style.display === 'none') return false
  const tag = live.localName
  const run = tag === 'tspan'
  const props =
    run || tag === 'text' ? TEXT : tag === 'stop' ? STOP : SHAPES.has(tag) ? SHAPE : GROUP
  // A run of a text has the look of its text: only what it changes is written.
  const around = run && live.parentElement ? getComputedStyle(live.parentElement) : undefined
  const declarations: string[] = []
  for (const name in props) {
    const value = style.getPropertyValue(name)
    const usual = around && name !== 'opacity' ? around.getPropertyValue(name) : props[name]
    if (value && value !== usual) declarations.push(`${name}:${plain(value)}`)
  }
  copy.removeAttribute('style')
  if (declarations.length) copy.setAttribute('style', declarations.join(';'))
  const transform = transformOf(style)
  if (transform) copy.setAttribute('transform', transform)

  const liveChildren = Array.from(live.children)
  // By the copy: the chart itself may hold the probe of `withPlainColors` too.
  Array.from(copy.children).forEach((twin, i) => {
    const child = liveChildren[i] as Element
    if (child.classList.contains('tc-hover-layer') || !inline(child, twin, plain)) twin.remove()
  })
  return true
}

/** A name on the page as its lines, with the place of each: long names wrap. */
function linesOf(name: Element): { text: string; left: number; middle: number }[] {
  const node = name.firstChild
  const lines: { text: string; left: number; middle: number }[] = []
  if (!node) return lines
  const range = name.ownerDocument.createRange()
  let at = 0
  let bottom = Number.NEGATIVE_INFINITY
  for (const letter of name.textContent ?? '') {
    range.setStart(node, at)
    at += letter.length
    range.setEnd(node, at)
    const box = range.getBoundingClientRect()
    const middle = box.top + box.height / 2
    // Spaces at the end of a line have no place of their own.
    if (box.width && middle > bottom) {
      lines.push({ text: '', left: box.left, middle })
      bottom = box.bottom
    }
    const line = lines[lines.length - 1]
    if (!line) continue
    line.text += letter
    if (box.width) line.left = Math.min(line.left, box.left)
  }
  return lines
}

/**
 * The legend as the page lays it out: every entry at its place relative to
 * the legend box, with its swatch and its name.
 */
function legendLayer(container: Element, plain: Plain): { svg: Element; box: DOMRect } | undefined {
  const legend = container.querySelector(':scope > .tc-legend')
  const items = legend ? Array.from(legend.querySelectorAll('.tc-legend-item')) : []
  if (!legend || !items.length) return undefined
  const doc = container.ownerDocument
  // The default, `'auto'`, wears them in forced colors.
  const forced = matchMedia('(forced-colors: active)').matches
  const patterned = container.querySelector(`:scope > svg.${forced ? 'tc-chart' : 'tc-patterned'}`)
  const box = legend.getBoundingClientRect()
  const g = doc.createElementNS(SVG_NS, 'g')
  for (const item of items) {
    const name = item.querySelector('.tc-legend-name')
    if (!name) continue
    const n = name.getBoundingClientRect()
    // A chart that wears its patterns has them in the copied svg: the swatch takes its slot's.
    const slot = /\btc-series-([1-8])\b/.exec(item.getAttribute('class') ?? '')?.[1] ?? 'other'
    const pattern = patterned
      ? getComputedStyle(patterned).getPropertyValue(`--tc-pattern-${slot}`).trim()
      : ''
    const text = getComputedStyle(name)
    const label = doc.createElementNS(SVG_NS, 'text')
    label.setAttribute('x', String(round(n.left - box.left)))
    label.setAttribute('y', String(round(n.top - box.top + n.height / 2)))
    label.setAttribute('dy', '0.35em')
    label.setAttribute(
      'style',
      `fill:${plain(text.color)};font-family:${text.fontFamily};font-size:${text.fontSize};font-weight:${text.fontWeight}`,
    )
    const lines = linesOf(name)
    if (lines.length > 1) {
      for (const line of lines) {
        const row = doc.createElementNS(SVG_NS, 'tspan')
        row.setAttribute('x', String(round(line.left - box.left)))
        row.setAttribute('y', String(round(line.middle - box.top)))
        row.setAttribute('dy', '0.35em')
        row.textContent = line.text.trim()
        label.append(row)
      }
    } else label.textContent = name.textContent
    g.append(...swatchSVG(item, box, plain, pattern))
    const icon = item.querySelector(':scope > .tc-icon')
    if (icon) {
      const at = icon.getBoundingClientRect()
      const copy = icon.cloneNode(true) as Element
      inline(icon, copy, plain)
      copy.setAttribute('x', String(round(at.left - box.left)))
      copy.setAttribute('y', String(round(at.top - box.top)))
      copy.setAttribute('width', String(round(at.width)))
      copy.setAttribute('height', String(round(at.height)))
      g.append(copy)
    }
    g.append(label)
  }
  return { svg: g, box }
}

/**
 * The chart as a standalone SVG document: the computed styles are inlined,
 * hover marks left out and the chart at rest, also while it moves.
 *
 * ```ts
 * const svg = exportSVG(chart)
 * ```
 */
export function exportSVG(target: ExportTarget, options: ExportOptions = {}): string {
  const svg = rootOf(target)
  return atRest(svg, () => {
    const copy = svg.cloneNode(true) as SVGSVGElement
    return withPlainColors(svg, (plain) => draw(svg, copy, options, plain))
  })
}

/** The chart of `svg` drawn into `copy`, its clone, as markup. */
function draw(
  svg: SVGSVGElement,
  copy: SVGSVGElement,
  options: ExportOptions,
  plain: Plain,
): string {
  inline(svg, copy, plain)
  const doc = svg.ownerDocument
  const width = Number(svg.getAttribute('width'))
  const height = Number(svg.getAttribute('height'))
  copy.setAttribute('xmlns', SVG_NS)
  copy.removeAttribute('class')
  copy.removeAttribute('tabindex')
  copy.removeAttribute('data-resizing')
  copy.removeAttribute('aria-describedby')
  copy.removeAttribute('aria-activedescendant')

  const chartStyle = getComputedStyle(svg)
  const container = svg.parentElement
  const legend = options.legend !== false && container ? legendLayer(container, plain) : undefined
  let totalWidth = width
  let total = height
  if (legend) {
    // Chart and legend where the page shows them (above, below or beside),
    // with the gap between them, in one image as large as both.
    const { box } = legend
    const at = svg.getBoundingClientRect()
    const left = Math.min(at.left, box.left)
    const top = Math.min(at.top, box.top)
    const wrap = doc.createElementNS(SVG_NS, 'g')
    wrap.append(...Array.from(copy.childNodes))
    const move = (el: Element, x: number, y: number) => {
      if (x || y) el.setAttribute('transform', `translate(${round(x)} ${round(y)})`)
    }
    move(wrap, at.left - left, at.top - top)
    move(legend.svg, box.left - left, box.top - top)
    copy.append(wrap, legend.svg)
    totalWidth = round(Math.max(at.left + width, box.right) - left)
    total = round(Math.max(at.top + height, box.bottom) - top)
  }
  copy.setAttribute('width', String(totalWidth))
  copy.setAttribute('height', String(total))
  copy.setAttribute('viewBox', `0 0 ${totalWidth} ${total}`)

  // A name for the file itself, besides the aria-label.
  const name = svg.getAttribute('aria-label')
  if (name) {
    const title = doc.createElementNS(SVG_NS, 'title')
    title.textContent = name
    copy.prepend(title)
  }

  const background =
    options.background === undefined || options.background === 'auto'
      ? plain(chartStyle.getPropertyValue('--tc-surface').trim()) || undefined
      : options.background || undefined
  if (background) {
    const rect = doc.createElementNS(SVG_NS, 'rect')
    rect.setAttribute('width', '100%')
    rect.setAttribute('height', '100%')
    rect.setAttribute('fill', background)
    copy.insertBefore(rect, copy.querySelector(':scope > title')?.nextSibling ?? copy.firstChild)
  }
  return new XMLSerializer().serializeToString(copy)
}

/**
 * The chart as an image (PNG by default), drawn from `exportSVG()` at
 * `scale` pixels per chart pixel.
 *
 * ```ts
 * const blob = await exportImage(chart, { scale: 3 })
 * ```
 */
export async function exportImage(target: ExportTarget, options: ImageOptions = {}): Promise<Blob> {
  const { type = 'image/png', scale = 2, quality } = options
  const markup = exportSVG(target, {
    ...options,
    // JPEG has no transparency: without a background it would turn black.
    ...(type === 'image/jpeg' && options.background === false ? { background: '#fff' } : {}),
  })
  const doc = rootOf(target).ownerDocument
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  await image.decode()
  const canvas = doc.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('@tabler/charts: no 2d canvas to draw the image.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('@tabler/charts: could not encode.'))),
      type,
      quality,
    )
  })
}

/**
 * Timestamps in ISO 8601 on the clock of the chart, all as long as the most
 * exact one needs: days alone, or with the time (ending in `Z` in UTC).
 */
function isoDates(stamps: readonly number[], utc: boolean): (ms: number) => string {
  const iso = (ms: number) => {
    const date = new Date(utc ? ms : ms - new Date(ms).getTimezoneOffset() * 60_000)
    return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, -1) : ''
  }
  const all = stamps.map(iso).filter(Boolean)
  const cut = ['T00:00:00.000', ':00.000', '.000'].find((end) => all.every((t) => t.endsWith(end)))
  const zone = utc && !cut?.startsWith('T') ? 'Z' : ''
  return (ms) => {
    const text = iso(ms)
    return text && text.slice(0, text.length - (cut?.length ?? 0)) + zone
  }
}

/** Whether a chart has `{ labels, series }` data: a value per label in each series. */
const isSeries = (data: unknown): boolean => {
  const series = (data as { series?: unknown } | undefined)?.series
  return (
    Array.isArray(series) &&
    series.every(
      (s) =>
        Array.isArray(s?.values) &&
        s.values.every((v: unknown) => v == null || typeof v === 'number'),
    )
  )
}

/** The rows of the chart's data table, every one of them, with plain values. */
function tableRows(chart: Chart<object>): string[][] {
  const { config } = chart
  const model = chartModel(config)
  const hidden = new Set(
    (config.type.legend?.(model) ?? [])
      .map((item) => item.key)
      .filter((key) => chart.isHidden(key)),
  )
  const context: TableContext = {
    locale: config.locale,
    hidden,
    rtl: chart.rtl,
    plain: { dates: isoDates },
  }
  // A type of the page with such data needs no table for this.
  const table = isSeries((config as { data?: unknown }).data)
    ? seriesTable(model as CartesianOptions, context)
    : config.type.table?.(model, context, Number.POSITIVE_INFINITY)
  if (!table) throw new Error('@tabler/charts: this chart type has no data for a CSV.')
  return [table.columns, ...table.rows]
}

/**
 * The chart's data as CSV (RFC 4180): one row per category with a column per
 * visible series, as in the chart's data table but with every row and plain
 * values: numbers without their format, dates in ISO 8601, gaps empty. Shares
 * stay text ("12.5%"), and so does the table of a chart type of your own,
 * unless it reads `context.plain`. Text that a spreadsheet would run as a formula (`=`,
 * `+`, `-` or `@` first) is prefixed with `'`. Takes the rendered chart
 * itself, not its element.
 *
 * ```ts
 * const csv = exportCSV(chart)
 * ```
 */
export function exportCSV(chart: Chart<object>, options: CSVOptions = {}): string {
  if (!chart?.config?.type) {
    throw new Error('@tabler/charts: exportCSV() takes the chart, not its element.')
  }
  const delimiter = options.delimiter ?? ','
  const cell = (text: string): string => {
    // No formulas from the data: only numbers may start with a sign.
    const safe = /^[=+\-@\t\r]/.test(text) && !Number.isFinite(Number(text)) ? `'${text}` : text
    return safe.includes(delimiter) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  return tableRows(chart)
    .map((row) => row.map(cell).join(delimiter))
    .join('\r\n')
}

/**
 * Save the chart as a file: PNG by default, SVG, JPEG or WebP, or its data
 * as CSV (which needs the chart itself, not its element).
 *
 * ```ts
 * button.onclick = () => downloadChart(chart, { format: 'svg', filename: 'sales' })
 * ```
 */
export async function downloadChart(
  target: ExportTarget,
  options: DownloadOptions = {},
): Promise<void> {
  const { format = 'png' } = options
  const svg = rootOf(target)
  const blob =
    format === 'csv'
      ? // With a byte order mark, so spreadsheets read it as UTF-8.
        new Blob([`﻿${exportCSV(target as Chart<object>, options)}`], {
          type: 'text/csv;charset=utf-8',
        })
      : format === 'svg'
        ? new Blob([exportSVG(target, options)], { type: 'image/svg+xml' })
        : await exportImage(target, { ...options, type: `image/${format}` })
  // A chart without a title is named after its type and series for screen readers, not for files.
  const chart = 'config' in target ? target : chartOf(svg.parentElement)
  const title = chart ? chart.config.title : svg.getAttribute('aria-label')
  const name = (options.filename ?? title ?? 'chart').replace(/[\\/:*?"<>|]+/g, '').trim()
  const link = svg.ownerDocument.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${name || 'chart'}.${format === 'jpeg' ? 'jpg' : format}`
  link.click()
  // Give the browser a moment to start the download before the URL goes.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
