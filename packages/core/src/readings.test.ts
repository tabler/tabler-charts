// @vitest-environment happy-dom
/** A value reads the same in the tooltip and in the data table, and is whole in a file, whatever the chart type. */
import { afterEach, describe, expect, test } from 'vitest'
import type { ChartConfig } from './chart.ts'
import { Chart } from './chart-default.ts'
import { types } from './chart-types.ts'
import type { MapData } from './charts/map.ts'
import { exportCSV } from './export-chart.ts'
import './index.ts'
import './log.ts'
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
    width: 500,
    height: 300,
    locale: 'en-US',
    animate: false,
    table: 'visible',
    ...config,
  } as unknown as ChartConfig<object>)
  charts.push(chart)
  flush()
  return chart
}
/** The texts of the first hit, and the cells of the first row of the table. */
const tip = (chart: Chart<object>, index = 0) =>
  chart.interaction?.hitIndex(index)?.items.map((item) => item.text) ?? []
const row = (chart: Chart<object>, index = 0) => {
  const tr = chart.element.querySelectorAll('.tc-table tbody tr')[index]
  return [...(tr?.querySelectorAll('td') ?? [])].map((td) => td.textContent)
}

const N = 24_812
const format = { notation: 'compact' } as const
const list = { data: [{ name: 'A', value: N }], format }
const grid = { labels: ['x', 'y', 'z'], series: [{ name: 'A', values: [N, N, N] }] }
const land: MapData = {
  width: 100,
  height: 50,
  projection: { type: 'miller', scale: 16, translate: [50, 25] },
  regions: { A: { name: 'Aland', path: 'M10 10l20 0 0 20-20 0z' } },
}
/** Options of each type that show the value `N` first, in a compact format. */
const samples: Record<string, object> = {
  line: { data: grid, y: { format } },
  area: { data: grid, y: { format } },
  bar: { data: grid, y: { format } },
  bump: { data: grid, format },
  boxplot: { data: [{ name: 'a', values: [N] }], y: { format } },
  candlestick: { data: [{ x: 'a', open: N, high: N, low: N, close: N }], y: { format } },
  scatter: { data: { series: [{ name: 'A', points: [{ x: 1, y: N }] }] }, y: { format } },
  radar: { data: grid, r: { format } },
  heatmap: { data: grid, format },
  calendar: { data: [{ date: '2026-01-05', value: N }], format },
  map: { map: land, data: { A: N }, format },
  pie: list,
  donut: list,
  funnel: list,
  waterfall: { data: [{ name: 'A', value: N, total: true }], y: { format } },
  slope: { data: grid, y: { format } },
  histogram: { data: [{ from: 0, to: 1, value: N }], y: { format } },
  treemap: list,
  sparkline: { data: [N, N], format },
  'percentage-bar': list,
  waffle: list,
  gauge: { ...list, max: 30_000 },
  'radial-bar': list,
  bullet: { data: [{ name: 'A', value: N, target: N }], format },
  parliament: { data: [{ name: 'A', seats: 1248 }], format },
  sankey: {
    data: { nodes: [{ id: 'A' }, { id: 'B' }], links: [{ from: 'A', to: 'B', value: N }] },
    format,
  },
  'range-bar': { data: [{ name: 'A', from: N, to: 2 * N }], x: { format } },
}

describe('a compact format keeps three digits in the tooltip and the table', () => {
  test('every chart type is checked here', () => {
    expect(Object.keys(samples).sort()).toEqual(Object.keys(types).sort())
  })

  test.each(Object.keys(samples))('%s', (name) => {
    const chart = make({ type: types[name], ...samples[name] })
    const text = name === 'parliament' ? '1.25K' : '24.8K'
    expect(tip(chart).join(' ')).toContain(text)
    // A sparkline has no table.
    if (name !== 'sparkline') expect(row(chart).join(' ')).toContain(text)
    expect([...tip(chart), ...row(chart)].join(' ')).not.toMatch(/(?<![\d.])(25|1\.2)K/)
  })

  test.each(Object.keys(samples))('%s: the whole number in a CSV file', (name) => {
    const chart = make({ type: types[name], ...samples[name] })
    // A sparkline has no table, so no file either.
    if (name === 'sparkline') expect(() => exportCSV(chart)).toThrow(/no data for a CSV/)
    else
      expect(exportCSV(chart).split(/[,\r\n]+/)).toContain(name === 'parliament' ? '1248' : `${N}`)
  })

  test('digits the page asks for win', () => {
    const chart = make({
      type: types.donut,
      data: list.data,
      format: { ...format, maximumFractionDigits: 0 },
    })
    expect(tip(chart)).toEqual(['25K (100%)'])
    expect(row(chart)).toEqual(['25K', '100%'])
  })

  test.each(['bar', 'heatmap', 'scatter'])(
    'a label on a mark of a %s reads like its tooltip',
    (name) => {
      // (Room over the bars.)
      const room = name === 'bar' ? { y: { format, max: 30_000 } } : {}
      const chart = make({ type: types[name], ...samples[name], ...room, valueLabels: true })
      const labels = [...chart.element.querySelectorAll('.tc-value-label')].map(
        (t) => t.textContent,
      )
      expect(labels[0]).toBe('24.8K')
    },
  )

  test('a label is shorter where the cell has no room for more digits', () => {
    const labels = Array.from({ length: 12 }, (_, i) => `${i}`)
    const values = labels.map(() => N)
    const data = { labels, series: [{ name: 'A', values }] }
    const chart = make({ type: types.heatmap, data, format, valueLabels: true, width: 440 })
    const texts = [...chart.element.querySelectorAll('.tc-value-label')].map((t) => t.textContent)
    expect(texts).toEqual(values.map(() => '25K'))
  })

  test('the value at the pointer has the precision of a pixel', () => {
    const data = { labels: ['x', 'y'], series: [{ name: 'A', values: [10_100, 10_900] }] }
    const chart = make({ type: types.line, data, y: { format }, crosshair: { value: true } })
    const read = new Set<string | undefined>()
    for (let y = 100; y < 110; y++) read.add(chart.interaction?.hitTest(200, y)?.cursor?.text)
    expect(read.size).toBe(10)
  })

  test('the number drawn inside a donut and on a tile stays short', () => {
    const texts = (chart: Chart<object>) =>
      [...chart.element.querySelectorAll('svg.tc-chart text')].map((text) => text.textContent)
    expect(texts(make({ type: types.donut, ...list, center: true }))).toContain('25K')
    expect(texts(make({ type: types.treemap, ...list }))).toContain('25K')
  })
})

describe('a value with no place on a log axis', () => {
  const config = {
    type: types.line,
    data: { labels: ['x', 'y', 'z'], series: [{ name: 'A', values: [0, null, 100] }] },
    y: { scale: 'log' },
  }

  test.each(['line', 'bar'])('is written in the tooltip and the table of a %s chart', (name) => {
    const chart = make({ ...config, type: types[name] })
    expect([tip(chart), row(chart)]).toEqual([['0'], ['0']])
    // It is not drawn, so a hit has no value or point for it.
    expect(chart.interaction?.hitIndex(0)?.items[0]).toMatchObject({ value: null })
  })

  test('only a missing value is a dash', () => {
    const chart = make(config)
    expect([tip(chart, 1), row(chart, 1)]).toEqual([['–'], ['–']])
  })
})
