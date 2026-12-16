// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from './chart.ts'
import { Chart } from './chart-default.ts'
import { bar } from './charts/bar.ts'
import { line } from './charts/line.ts'
import { radar } from './charts/radar.ts'
import { exportSVG } from './export.ts'
import { renderToString } from './render/string.ts'
import { swatch } from './swatch.ts'
import './index.ts'

const labels = ['a', 'b', 'c']
const series = [
  { name: 'One', values: [1, 2, 3], color: 'red' },
  { name: 'Two', values: [3, 2, 1], color: 'blue' },
]
const dashed = series.map((s) => ({ ...s, dash: '4 2' }))

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

// happy-dom does not inherit the custom properties an entry sets inline: the
// colors come from a stylesheet here, and dashes are checked in a browser
// (tests/visual/swatches.spec.ts).
const COLORS = `
  .tc-series-1 :is(.tc-legend-swatch, .tc-legend-line) { --tc-series-color: red }
  .tc-series-2 :is(.tc-legend-swatch, .tc-legend-line) { --tc-series-color: blue }
`

/** A chart, and the swatches of its exported legend by tag. */
function mount(config: object, css = '') {
  const style = document.createElement('style')
  style.textContent = COLORS + css
  document.head.append(style)
  const el = document.createElement('div')
  document.body.append(el)
  const chart = new Chart(el, {
    width: 300,
    height: 200,
    id: 'x',
    locale: 'en-US',
    ...config,
  } as ChartConfig<object>)
  const svg = new DOMParser().parseFromString(exportSVG(chart), 'image/svg+xml').documentElement
  const legend = svg.querySelector(':scope > g:last-of-type') as Element
  return {
    el,
    tags: [...legend.children].map((child) => child.localName).join(' '),
    styles: [...legend.children]
      .filter((child) => child.localName !== 'text')
      .map((child) => child.getAttribute('style') ?? ''),
  }
}

describe('every kind of swatch is on the page and in the export', () => {
  const radarData = { labels, series }
  const kinds: [string, object, string, string][] = [
    ['dot', { type: line, data: { labels, series } }, 'circle', 'fill:red'],
    ['line', { type: radar, data: radarData }, 'line', 'stroke:red;stroke-width:2px'],
    [
      'dashed line',
      { type: radar, data: { labels, series: dashed } },
      'line',
      'stroke:red;stroke-width:2px',
    ],
    [
      'line with a dot',
      { type: radar, points: true, data: radarData },
      'line circle',
      'stroke:red',
    ],
    [
      'pattern',
      {
        type: bar,
        patterns: true,
        data: { labels, series },
      },
      'circle',
      'fill:url(#x-pattern-1)',
    ],
  ]
  test.each(kinds)('%s', (_, config, tags, style) => {
    const { el, tags: exported, styles } = mount(config)
    expect(el.querySelectorAll('.tc-legend-item')).toHaveLength(2)
    expect(exported).toBe(`${tags} text ${tags} text`)
    expect(styles[0]).toContain(style)
  })

  test.each(kinds)('%s, hidden', (_, config, tags) => {
    const { data } = config as { data: { series: object[] } }
    const [first, second] = data.series
    const hidden = { ...data, series: [first, { ...second, hidden: true }] }
    const { tags: exported, styles } = mount({ ...config, data: hidden })
    expect(exported).toBe(`${tags} text ${tags} text`)
    for (const style of styles.slice(styles.length / 2)) {
      expect(style).toMatch(/^fill:none;stroke:blue|;opacity:0\.4$/)
    }
  })

  test.each([
    ['polygon(50% 0%, 100% 100%, 0% 100%)', 3],
    ['inset(10% round 1px)', 4],
  ])('a marker cut with %s', (clip, corners) => {
    const { tags } = mount(
      { type: line, data: { labels, series } },
      `.tc-legend-swatch { clip-path: ${clip} }`,
    )
    expect(tags).toBe('path text path text')
    const d = document.querySelectorAll('.tc-legend-swatch')
    expect(d).toHaveLength(2)
    const svg = exportSVG(document.querySelector('svg.tc-chart') as Element)
    const path = /<path d="([^"]+)" style="fill:red"/.exec(svg)?.[1] ?? ''
    expect(path.match(/[ML]/g)).toHaveLength(corners)
  })
})

describe('swatch()', () => {
  const gradient = (dash?: string) =>
    /--tc-swatch-line:([^"]*)"/.exec(renderToString(swatch('legend', { dash })))?.[1]

  test('dashes a line like a stroke-dasharray', () => {
    const color = 'var(--tc-series-color)'
    expect(gradient('6 3')).toBe(`repeating-linear-gradient(90deg,${color} 0px 6px,#0000 6px 9px)`)
    // One length is the dash and the gap.
    expect(gradient('4px')).toBe(gradient('4, 4'))
    for (const solid of [undefined, '', 'none', '0', '-1 2', '4;color:red']) {
      if (solid === '4;color:red') expect(gradient(solid)).not.toContain('color:red')
      else expect(gradient(solid), String(solid)).toBeUndefined()
    }
  })

  test('the chart is the only svg of its legend and tooltip', () => {
    const { el } = mount({ type: radar, points: true, data: { labels, series: dashed } })
    expect(el.querySelectorAll('svg')).toHaveLength(1)
    expect(el.querySelector('svg')?.classList.contains('tc-chart')).toBe(true)
  })
})
