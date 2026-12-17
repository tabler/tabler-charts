/**
 * Swatches: the small drawing that stands for a series in a legend or tooltip
 * entry. The page draws them in HTML and CSS, so the chart stays the only
 * `<svg>` in its container; `swatchSVG()` draws the same swatch for an
 * export. Both live here, so a kind of swatch is never added to only one.
 */
import { round } from './layout.ts'
import { h, type VNode } from './vnode.ts'

/** A swatch drawn as a short line: dashed with `dash`, with the dot on it when `point` is set. */
export interface SwatchLine {
  /** A `stroke-dasharray`. */
  dash?: string | undefined
  point?: boolean
}

/**
 * A `stroke-dasharray` as a CSS gradient along the line, in the color of the
 * series; `undefined` for a solid line (and for a value that is no dash).
 */
function dashes(dash: string | undefined): string | undefined {
  const list = (dash?.trim() ? dash.trim().split(/[\s,]+/) : []).map(Number.parseFloat)
  if (!list.every((n) => n >= 0) || !list.some((n) => n > 0)) return undefined
  // An odd list repeats with dashes and gaps swapped, as in SVG.
  if (list.length % 2) list.push(...list)
  let at = 0
  const stops = list.map((n, i) => {
    const from = at
    at += n
    return `${i % 2 ? '#0000' : 'var(--tc-series-color)'} ${from}px ${at}px`
  })
  return `repeating-linear-gradient(90deg,${stops.join(',')})`
}

/** The swatch of a legend or tooltip entry; its color and shape come from the entry (style.css). */
export function swatch(where: 'legend' | 'tooltip', line?: SwatchLine): VNode {
  const dot = (attrs = {}) => h('span', { class: `tc-${where}-swatch`, ...attrs })
  if (!line) return dot({ 'aria-hidden': 'true' })
  return h(
    'span',
    {
      class: 'tc-legend-line',
      // A map, so a dash from data cannot inject CSS (see normalizeStyle).
      style: { '--tc-swatch-line': dashes(line.dash) },
      'aria-hidden': 'true',
    },
    line.point && dot(),
  )
}

/** The outline a swatch is cut to on the page (its `clip-path`, in percent), as a path in its box. */
function outline(clip: string, x: number, y: number, size: number): string {
  const n = (clip.match(/[\d.]+(?=%)/g) ?? []).map(Number)
  // The square is an inset: one number, the same from every side.
  const [a = 0] = n
  const list = clip.startsWith('inset') ? [a, a, 100 - a, a, 100 - a, 100 - a, a, 100 - a] : n
  let d = ''
  for (let i = 0; i < list.length; i += 2) {
    const at = (from: number, k: number) => round(from + ((list[k] as number) / 100) * size)
    d += `${i ? 'L' : 'M'}${at(x, i)},${at(y, i + 1)}`
  }
  return d && `${d}Z`
}

/**
 * The swatch of a legend entry on the page as SVG, its line below its dot,
 * at its place relative to `origin`. `plain` says a color as the file can
 * keep it; `pattern` is the fill the chart gives the entry's slot, for a
 * swatch that wears a pattern.
 */
export function swatchSVG(
  entry: Element,
  origin: { left: number; top: number },
  plain: (color: string) => string,
  pattern = '',
): Element[] {
  const out: Element[] = []
  const hidden = entry.classList.contains('tc-legend-item-hidden')
  const add = (tag: string, attrs: Record<string, string | number>) => {
    const el = entry.ownerDocument.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const name in attrs) el.setAttribute(name, String(attrs[name]))
    out.push(el)
  }
  const line = entry.querySelector('.tc-legend-line')
  if (line) {
    const style = getComputedStyle(line)
    const box = line.getBoundingClientRect()
    const y = round(box.top - origin.top + box.height / 2)
    const dash = style.getPropertyValue('--tc-series-dash').trim()
    add('line', {
      x1: round(box.left - origin.left),
      y1: y,
      x2: round(box.right - origin.left),
      y2: y,
      style:
        `stroke:${plain(style.getPropertyValue('--tc-series-color').trim())};stroke-width:2px` +
        (dash ? `;stroke-dasharray:${dash}` : '') +
        (hidden ? ';opacity:0.4' : ''),
    })
  }
  const dot = entry.querySelector('.tc-legend-swatch')
  if (dot) {
    const style = getComputedStyle(dot)
    const box = dot.getBoundingClientRect()
    const color = plain(style.getPropertyValue('--tc-series-color').trim())
    const left = box.left - origin.left
    const top = box.top - origin.top
    const d = outline(style.clipPath ?? '', left, top, box.width)
    // Next to marker shapes a swatch is solid, whatever its chart wears.
    const worn = pattern.startsWith('url(') && style.backgroundImage !== 'none'
    const fill = worn ? pattern : color
    const look = {
      style: hidden ? `fill:none;stroke:${color};stroke-width:1.5px` : `fill:${fill}`,
    }
    if (d) add('path', { d, ...look })
    else {
      add('circle', {
        cx: round(left + box.width / 2),
        cy: round(top + box.height / 2),
        r: round(box.width / 2 - (hidden ? 0.75 : 0)),
        ...look,
      })
    }
  }
  return out
}
