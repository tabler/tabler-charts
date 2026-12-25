// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig } from '../chart.ts'
import { Chart } from '../chart-default.ts'
import '../end-labels.ts'
import { exportSVG } from '../export.ts'
import { features } from '../features.ts'
import '../icons.ts'
import { legendContent } from '../legend.ts'
import { renderToString } from '../render/string.ts'
import { renderContainer } from '../render-container.ts'
import { flush } from '../scheduler.ts'
import { findByClass } from '../test-utils.ts'
import type { VNode } from '../vnode.ts'
import { bump } from './bump.ts'
import { type Icon, iconMark, iconRoom } from './icons.ts'
import { line } from './line.ts'
import { donut } from './pie.ts'
import { slope } from './slope.ts'
import { waffle } from './waffle.ts'

const BOX = 'M0,0H24V24H0Z'
const markup = (icon: unknown) => {
  const mark = iconMark(icon as Icon)
  return mark && renderToString(mark)
}
const labels = ['a', 'b', 'c']
const data = {
  labels,
  series: [
    { name: 'One', values: [1, 2, 3], icon: BOX },
    { name: 'Two', values: [3, 1, 2] },
  ],
}
const size = { width: 400, height: 200 }
const build = (config: object): VNode =>
  buildChart({ locale: 'en-US', ...size, ...config } as ChartConfig<object>, size) as VNode
const shift = (node: VNode | undefined) =>
  Number(/translate\((-?[\d.]+)px/.exec(String(node?.attrs.style))?.[1])

afterEach(() => {
  document.body.innerHTML = ''
})

describe('iconMark()', () => {
  test('draws path data in the color of the text, in a 24 × 24 box', () => {
    const svg = markup(BOX)
    expect(svg).toContain('viewBox="0 0 24 24"')
    expect(svg).toContain(`d="${BOX}" style="fill:currentColor"`)
    expect(svg).toContain('aria-hidden="true"')
  })

  test('takes colors, strokes and a box of its own', () => {
    const svg = markup({
      viewBox: '0 0 48 24',
      paths: [BOX, { d: BOX, fill: '#f00' }, { d: BOX, stroke: 'currentColor' }],
    })
    expect(svg).toContain('width="2.5em" height="1.25em" viewBox="0 0 48 24"')
    expect(svg).toContain('fill:#f00')
    expect(svg).toContain('fill:none;stroke:currentColor;stroke-width:2')
  })

  test('draws nothing for what is no icon, and falls back to the default box', () => {
    for (const bad of [undefined, null, '', 4, {}, { paths: 'x' }, { paths: [null, 3, {}] }]) {
      expect(markup(bad)).toBeNull()
      expect(iconRoom(bad as Icon, 10)).toBe(0)
    }
    for (const viewBox of ['', 'x', '0 0 0 24', '0 0 24', '0 0 1e999 1', 5]) {
      expect(markup({ viewBox, paths: [BOX] })).toContain('viewBox="0 0 24 24"')
    }
  })

  test('data brings in no markup, CSS or request', () => {
    const evil = 'red;background:url(https://attacker.example/x)'
    const svg = markup({
      viewBox: '"><script>',
      paths: [{ d: '"><script>alert(1)</script>', fill: evil, stroke: evil, onclick: 'x' }],
    })
    expect(svg).not.toMatch(/<script|attacker|onclick/)
  })

  test('a very wide icon is fitted into four times its height', () => {
    expect(iconRoom({ viewBox: '0 0 1000 10', paths: [BOX] }, 10)).toBeCloseTo(54)
  })
})

describe('icon', () => {
  test('stands before the name in the legend', () => {
    const html = renderToString(
      legendContent([{ key: 'a', name: 'A', index: 0, icon: BOX }], new Set()),
    )
    expect(html).toMatch(/tc-legend-swatch.*<svg[^>]*tc-icon.*tc-legend-name/)
  })

  test.each([
    ['line', { type: line, endLabels: true }],
    ['bump', { type: bump }],
    ['slope', { type: slope }],
  ])('makes room before the names at the ends of a %s chart', (_, config) => {
    const bare = { ...data, series: data.series.map(({ icon: _, ...s }) => s) }
    // (The values before the lines of a slope chart have no name, and so no icon.)
    const texts = findByClass(build({ ...config, data }), 'tc-end-label-text').slice(-2)
    const icons = findByClass(build({ ...config, data }), 'tc-end-label-icon')
    expect(icons).toHaveLength(1)
    // The names stay in one column, past the icon.
    expect(new Set(texts.map(shift)).size).toBe(1)
    expect(shift(texts[0]) - shift(icons[0])).toBeCloseTo(iconRoom(BOX, 12), 0)
    // Without icons nothing moves.
    expect(findByClass(build({ ...config, data: bare }), 'tc-end-label-icon')).toHaveLength(0)
  })

  test('is mirrored in a right-to-left chart, and beside a bump line that stops early', () => {
    const [text] = findByClass(build({ type: bump, data, rtl: true }), 'tc-end-label-text')
    const [icon] = findByClass(build({ type: bump, data, rtl: true }), 'tc-end-label-icon')
    expect(shift(text)).toBeLessThan(shift(icon))
    const mark = icon?.children[0] as VNode
    expect(Number(mark.attrs.x) + Number(mark.attrs.width)).toBeCloseTo(0, 1)

    const early = {
      labels,
      series: [{ name: 'One', values: [1, 2, null], icon: BOX }, data.series[1]],
    }
    expect(findByClass(build({ type: bump, data: early }), 'tc-end-label-icon')).toHaveLength(1)
  })

  test.each([
    ['line', { type: line, data }],
    ['bump', { type: bump, data }],
    ['donut', { type: donut, data: [{ name: 'One', value: 2, icon: BOX }] }],
    ['waffle', { type: waffle, data: [{ name: 'One', value: 2, icon: BOX }] }],
  ])('shows in the tooltip of a %s chart, and in an export', (_, config) => {
    const el = document.createElement('div')
    document.body.append(el)
    const chart = new Chart(el, { ...size, ...config } as never)
    flush()
    el.querySelector('svg.tc-chart')?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
    )
    flush()
    expect(el.querySelectorAll('.tc-tooltip .tc-icon')).toHaveLength(1)
    if (config.type !== donut && config.type !== waffle)
      expect(exportSVG(chart as never)).toContain(BOX)
    chart.destroy()
  })

  test('stands in the tooltip title of a slope chart, where the rows are moments', () => {
    const el = document.createElement('div')
    document.body.append(el)
    const chart = new Chart(el, { ...size, type: slope, data })
    flush()
    el.querySelector('svg.tc-chart')?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
    )
    flush()
    expect(el.querySelectorAll('.tc-tooltip-title .tc-icon')).toHaveLength(1)
    expect(el.querySelectorAll('.tc-tooltip-item .tc-icon')).toHaveLength(0)
    expect(exportSVG(chart as never)).toContain(BOX)
    chart.destroy()
  })

  test('on the core without the import, names it', () => {
    const saved = features.icons
    delete features.icons
    // The legend of a chart, of series and of slices.
    const legend = (config: object) => () =>
      renderContainer({ ...size, ...config } as ChartConfig<object>, size)
    try {
      expect(() => build({ type: bump, data })).toThrow('@tabler/charts/icons')
      expect(() => build({ type: line, data, endLabels: true })).toThrow('@tabler/charts/icons')
      expect(legend({ type: line, data })).toThrow('@tabler/charts/icons')
      const slices = [
        { name: 'One', value: 2, icon: BOX },
        { name: 'Two', value: 1 },
      ]
      expect(legend({ type: donut, data: slices })).toThrow('@tabler/charts/icons')
    } finally {
      if (saved) features.icons = saved
    }
  })
})
