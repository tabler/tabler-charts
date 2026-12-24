// @vitest-environment happy-dom
/** Pointing at a legend entry keeps its marks and fades the others, whatever the chart type. */
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from './chart.ts'
import { Chart } from './chart-default.ts'
import { types } from './chart-types.ts'
import './index.ts'
import './line.ts'
import './value-labels.ts'
import { flush } from './scheduler.ts'

const charts: Chart<object>[] = []
afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy()
  document.body.innerHTML = ''
})

const make = (config: object) => {
  const el = document.createElement('div')
  document.body.append(el)
  const chart = new Chart(el, {
    width: 600,
    height: 300,
    locale: 'en-US',
    animate: false,
    legend: true,
    valueLabels: { points: 'all' },
    ...config,
  } as unknown as ChartConfig<object>)
  charts.push(chart)
  flush()
  return chart
}

/** Point at an entry; what its marks are called, the ones that stay and the ones that fade. */
function focus(chart: Chart<object>, key: string, name: (mark: Element) => string | null) {
  chart.element
    .querySelector(`.tc-legend-item[data-key="${key}"]`)
    ?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  const lit = new Set<string>()
  const faded = new Set<string>()
  for (const mark of chart.element.querySelectorAll('svg.tc-chart :is(.tc-series, [data-entry])')) {
    const text = name(mark)
    if (text) (mark.matches('.tc-series-focus') ? lit : faded).add(text)
  }
  return { lit: [...lit].sort(), faded: [...faded].sort() }
}

const labels = ['a', 'b', 'c']
const grid = {
  labels,
  series: [
    { name: 'P', values: [1, 2, 3] },
    { name: 'Q', values: [3, 2, 1] },
    { name: 'R', values: [2, 5, 2] },
  ],
}
const list = [
  { name: 'P', value: 5 },
  { name: 'Q', value: 3 },
  { name: 'R', value: 2 },
]
const samples: Record<string, object> = {
  line: { data: grid },
  area: { data: grid, stacked: true },
  bar: { data: grid },
  radar: { data: grid },
  heatmap: { data: grid, colorBy: 'series' },
  scatter: {
    data: { series: grid.series.map((s, i) => ({ name: s.name, points: [{ x: i, y: i }] })) },
  },
  pie: { data: list },
  donut: { data: list },
  'percentage-bar': { data: list },
  waffle: { data: list },
  gauge: { data: list },
  parliament: { data: list.map(({ name, value }) => ({ name, seats: value })) },
  treemap: { data: list },
}

describe('pointing at a legend entry', () => {
  test.each(Object.keys(samples))('keeps its own series in a %s', (name) => {
    const chart = make({ type: types[name], ...samples[name] })
    const result = focus(chart, 'Q', (mark) => mark.getAttribute('data-series'))
    expect(result).toEqual({ lit: ['Q'], faded: ['P', 'R'] })
  })

  const flow = {
    nodes: [
      { name: 'A' },
      { name: 'B', color: '#f00' },
      { name: 'X' },
      { name: 'Y', color: '#0a0' },
    ],
    links: [
      { from: 'A', to: 'X', value: 5 },
      { from: 'B', to: 'Y', value: 4 },
      { from: 'B', to: 'X', value: 2 },
    ],
  }

  test('keeps the nodes of its color in a sankey, and what flows out of them', () => {
    const chart = make({ type: types.sankey, data: flow })
    const nodes = (mark: Element) => mark.getAttribute('data-series')
    expect(focus(chart, 'B', nodes)).toEqual({ lit: ['B'], faded: ['A', 'X', 'Y'] })
    expect(focus(chart, 'Y', nodes)).toEqual({ lit: ['Y'], faded: ['A', 'B', 'X'] })
    const links = [...chart.element.querySelectorAll('.tc-sankey-link')]
    focus(chart, 'B', nodes)
    expect(links.map((link) => link.matches('.tc-series-focus'))).toEqual([false, true, true])
  })

  test('a color of two nodes in a sankey is one entry', () => {
    const nodes = flow.nodes.map((n) => (n.name === 'X' ? { ...n, color: '#f00' } : n))
    const chart = make({ type: types.sankey, data: { ...flow, nodes } })
    const result = focus(chart, 'B', (mark) => mark.getAttribute('data-series'))
    expect(result).toEqual({ lit: ['B', 'X'], faded: ['A', 'Y'] })
  })

  test('keeps the cells of its range in a heatmap, and their labels', () => {
    const ranges = [
      { name: 'low', to: 3, color: 'red' },
      { name: 'high', from: 3, color: 'blue' },
    ]
    const data = {
      labels: ['a', 'b'],
      series: [
        { name: 'P', values: [1, 5] },
        { name: 'Q', values: [6, 2] },
      ],
    }
    const chart = make({ type: types.heatmap, data, ranges })
    const label = (mark: Element) => (mark.localName === 'text' ? mark.textContent : null)
    expect(focus(chart, 'low', label)).toEqual({ lit: ['1', '2'], faded: ['5', '6'] })
    const cells = [...chart.element.querySelectorAll('.tc-heatmap-cells .tc-cell')]
    expect(cells.map((cell) => cell.matches('.tc-series-focus'))).toEqual([
      true,
      false,
      false,
      true,
    ])
  })

  test('fades no sum of several series in a calendar', () => {
    const days = (value: number) => [{ date: '2026-10-05', value }]
    const series = [
      { name: 'P', values: days(2) },
      { name: 'Q', values: days(3) },
    ]
    const chart = make({ type: types.calendar, data: { series } })
    const label = (mark: Element) => (mark.matches('.tc-value-label') ? mark.textContent : null)
    expect(focus(chart, 'Q', label)).toEqual({ lit: ['5'], faded: [] })
  })
})
