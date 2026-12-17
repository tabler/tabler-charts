/** Charts at the edges of their data: nothing shown, reversed and log axes, values without a place. */
import { describe, expect, test } from 'vitest'
import { type ChartConfig, chartToString, renderChart, resolveSize } from '../chart.ts'
import '../end-labels.ts'
import '../line.ts'
import '../log.ts'
import '../time.ts'
import '../zoom.ts'
import { area } from './area.ts'
import { bar } from './bar.ts'
import { calendar } from './calendar.ts'
import { candlestick } from './candlestick.ts'
import { line } from './line.ts'
import { map } from './map.ts'
import { radar } from './radar.ts'
import { scatter } from './scatter.ts'
import { sparkline } from './sparkline.ts'

const size = { width: 400, height: 240 }
const full = (config: object) => ({ id: 'e', locale: 'en-US', ...config }) as ChartConfig<object>
const svg = (config: object) => chartToString(full(config), size)
const interactionOf = (config: object) => renderChart(full(config), size).interaction
/** The text of every label of the axes. */
const axisLabels = (markup: string) =>
  [...markup.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map(([, text]) => text)
/** The d of every path with a class. */
const paths = (markup: string, name: string) =>
  [...markup.matchAll(/<path [^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => new RegExp(`class="${name}[" ]`).test(tag))
    .map((tag) => / d="([^"]*)"/.exec(tag)?.[1] ?? '')
/** The y of every point of a path of absolute M, L, C and V commands. */
const ys = (d: string) =>
  [...d.matchAll(/([MLC])([^A-Z]*)/g)].flatMap(([, , list = '']) =>
    list
      .trim()
      .split(/[ ,]+/)
      .map(Number)
      .filter((_, i) => i % 2 === 1),
  )

describe('a chart with every series hidden keeps its axes', () => {
  const two = (hidden: boolean, values = [100, 900]) => ({
    labels: ['a', 'b'],
    series: [
      { name: 'A', values, hidden },
      { name: 'B', values: [300, 400], hidden },
    ],
  })
  test.each([
    ['line', { type: line }],
    ['bar', { type: bar }],
    ['horizontal bar', { type: bar, orientation: 'horizontal' }],
    ['stacked area', { type: area, stacked: true }],
    ['stacked bar', { type: bar, stacked: true }],
    ['stacked bar in percent', { type: bar, stacked: 'percent' }],
    ['radar', { type: radar }],
  ])('%s', (_, config) => {
    expect(axisLabels(svg({ ...config, data: two(true) }))).toEqual(
      axisLabels(svg({ ...config, data: two(false) })),
    )
  })

  test('scatter', () => {
    const data = (hidden: boolean) => ({
      series: [
        {
          name: 'A',
          points: [
            { x: 10, y: 100 },
            { x: 70, y: 900 },
          ],
          hidden,
        },
      ],
    })
    expect(axisLabels(svg({ type: scatter, data: data(true) }))).toEqual(
      axisLabels(svg({ type: scatter, data: data(false) })),
    )
  })

  test('a line hidden over stacked bars does not stretch their axis', () => {
    const chart = (hidden: boolean) =>
      axisLabels(
        svg({
          type: bar,
          stacked: true,
          data: {
            labels: ['a'],
            series: [
              { name: 'A', values: [8] },
              { name: 'L', type: 'line', values: [900], hidden },
            ],
          },
        }),
      )
    expect(chart(false)).toContain('1,000')
    expect(chart(true)).not.toContain('1,000')
  })
})

test('a candle has the same body on a reversed axis', () => {
  // Its path goes down one side and up the other.
  const body = (y: object) => {
    const markup = svg({
      type: candlestick,
      y,
      radius: 0,
      data: [{ x: 'a', open: 2, high: 9, low: 1, close: 8 }],
    })
    const d = paths(markup, 'tc-candle-body')[0] ?? ''
    const [bottom = 0, top = 0] = [...d.matchAll(/V([\d.]+)/g)].map(([, v]) => Number(v))
    return bottom - top
  }
  const normal = body({ min: 0, max: 10 })
  expect(normal).toBeGreaterThan(50)
  expect(body({ min: 10, max: 0 })).toBeCloseTo(normal, 0)
})

test.each([
  ['line', line],
  ['area', area],
])('a stacked %s with a total of zero on a log axis stays in the chart', (_, type) => {
  const markup = svg({
    type,
    stacked: true,
    curve: 'linear',
    y: { scale: 'log' },
    data: {
      labels: ['a', 'b'],
      series: [
        { name: 'A', values: [10, 0] },
        { name: 'B', values: [10, 100] },
      ],
    },
  })
  const all = [...paths(markup, 'tc-line'), ...paths(markup, 'tc-area')].flatMap(ys)
  expect(all.length).toBeGreaterThan(0)
  expect(Math.max(...all)).toBeLessThanOrEqual(size.height)
})

test('the end label of a stack stands at its last value, not at the gap after it', () => {
  const markup = svg({
    type: area,
    stacked: true,
    endLabels: true,
    data: { labels: ['a', 'b', 'c', 'd'], series: [{ name: 'A', values: [5, 6, 7, null] }] },
  })
  const y = Number(
    /tc-end-label-text" style="transform:translate\([\d.]+px,([\d.]+)px/.exec(markup)?.[1],
  )
  // 7 of 8, not the bottom of the plot.
  expect(y).toBeLessThan(size.height / 3)
})

test('values past the last label count for nothing', () => {
  const chart = (type: unknown, values: number[]) =>
    svg({ type, endLabels: true, data: { labels: ['a', 'b'], series: [{ name: 'A', values }] } })
  for (const type of [line, bar]) expect(chart(type, [1, 2, 99])).toBe(chart(type, [1, 2]))
})

test('a pulsing point keeps its threshold color over connected gaps', () => {
  const ring = (connectNulls: boolean) =>
    /tc-pulses.*?<circle/.exec(
      svg({
        type: line,
        points: 'pulse',
        connectNulls,
        data: {
          labels: ['a', 'b', 'c', 'd'],
          series: [{ name: 'A', values: [10, null, 5, -5], threshold: 0 }],
        },
      }),
    )?.[0]
  expect(ring(false)).toContain('--tc-negative-color')
  expect(ring(true)).toContain('--tc-negative-color')
})

test('a time tick has no index, in a view too', () => {
  const seen = (view?: object) => {
    const indexes = new Set<number>()
    svg({
      type: line,
      view,
      x: {
        type: 'time',
        format: (_: unknown, index: number) => {
          indexes.add(index)
          return 'x'
        },
      },
      data: {
        labels: ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'],
        series: [{ name: 'A', values: [1, 2, 3, 4] }],
      },
    })
    return [...indexes]
  }
  expect(seen()).toEqual([-1])
  expect(seen({ start: 1, end: 3 })).toEqual([-1])
})

test('a map leaves room for its scale only when it draws one', () => {
  const shapes = {
    width: 100,
    height: 50,
    regions: { A: { name: 'A', path: 'M10 10h20v20h-20z' } },
  }
  const height = (data: object) =>
    resolveSize(full({ type: map, map: shapes, data, width: 400 }), { width: 400, height: 0 })
      .height
  expect(height({ XX: 5 })).toBe(height({}))
  expect(height({ A: 5 })).toBeGreaterThan(height({}))
})

test('the pulsing dot of a sparkline lies inside the chart', () => {
  const dot = (point: string) => {
    const tag = /<circle[^>]*tc-point-last[^>]*/.exec(
      svg({ type: sparkline, data: [1, 2, 3], point }),
    )?.[0]
    return / cx="([\d.]+)"/.exec(tag ?? '')?.[1]
  }
  expect(dot('pulse')).toBe(dot('last'))
})

test('a hidden series of a calendar is not one to point at', () => {
  const entry = (value: number) => [{ date: '2026-01-05', value }]
  const interaction = interactionOf({
    type: calendar,
    data: {
      series: [
        { name: 'A', values: entry(3) },
        { name: 'B', values: entry(4), hidden: true },
      ],
    },
  })
  expect(interaction?.hitIndex(0, 0)?.seriesIndex).toBe(0)
  expect(interaction?.hitIndex(0, 1)?.seriesIndex).toBeUndefined()
})
