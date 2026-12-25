// @vitest-environment happy-dom
/**
 * The size of a chart follows from its options alone, for every built-in
 * type: it does not matter whether they came at once or with `update()`, nor
 * whether the server or the browser asks.
 */
import { afterEach, describe, expect, test, vi } from 'vitest'
import { types } from './chart-types.ts'
import { Chart, type ChartConfig, flush, resolveSize } from './index.ts'
import { world } from './maps/world.ts'
import { missingTypes } from './test-utils.ts'

const series = (n: number) => ({
  labels: ['a', 'b', 'c'],
  series: Array.from({ length: n }, (_, i) => ({ name: `S${i}`, values: [1, 2, i + 3] })),
})
const slices = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: `N${i}`, value: i + 1, seats: i + 1 }))
const many = (make: (n: number) => unknown) => [{ data: make(1) }, { data: make(5) }]
const cartesian = many(series)
const named = many(slices)

/** Options of a type before and after an update that may change its height. */
const CASES: Record<string, object[]> = {
  line: cartesian,
  area: cartesian,
  bar: cartesian,
  bump: cartesian,
  radar: cartesian,
  heatmap: cartesian,
  pie: named,
  donut: named,
  gauge: named,
  'radial-bar': named,
  parliament: named,
  treemap: named,
  funnel: named,
  waterfall: named,
  slope: many((n) => ({ labels: ['a', 'b'], series: [{ name: 'A', values: [1, n] }] })),
  histogram: [{ data: [1, 2] }, { data: [1, 2, 3, 4, 9] }],
  'percentage-bar': named,
  waffle: named,
  bullet: named,
  sparkline: [{ data: [1, 2] }, { data: [1, 2, 3, 4] }],
  scatter: many((n) => ({ series: [{ name: 'A', points: [{ x: n, y: 1 }] }] })),
  boxplot: many((n) => [{ name: 'A', values: [1, 2, n] }]),
  candlestick: many((n) => [{ x: `2026-01-0${n}`, open: 1, high: 4, low: 1, close: 2 }]),
  'range-bar': many((n) => [{ name: 'A', from: 0, to: n }]),
  sankey: many((n) => ({ links: [{ from: 'a', to: 'b', value: n }] })),
  calendar: [
    { data: [{ date: '2026-10-26', value: 3 }], weeks: 12, from: undefined, to: undefined },
    { data: [], weeks: undefined, from: '2025-01-01', to: '2026-12-31' },
  ],
  map: [
    { map: world, data: {} },
    { map: { ...world, height: world.width }, data: { PL: 1 } },
  ],
}

const charts: Chart<never>[] = []
afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy()
  vi.restoreAllMocks()
})

function chartOf(config: object): Chart<never> {
  const element = document.createElement('div')
  document.body.append(element)
  const chart = new Chart(element, {
    width: 600,
    locale: 'en-US',
    animate: false,
    ...config,
  } as ChartConfig<never>)
  charts.push(chart)
  return chart
}

function sizeAfter(first: object, ...updates: object[]) {
  const chart = chartOf(first)
  for (const options of updates) {
    chart.update(options as never)
    flush()
  }
  return chart.size
}

test('every chart type is covered', () => {
  expect(missingTypes(Object.keys(CASES))).toEqual([])
})

describe.each(Object.entries(CASES))('the size of %s', (name, [before, after]) => {
  const type = types[name]
  const one = { type, ...before }
  const other = { type, ...after }

  test('is the same after an update as from the start', () => {
    expect(sizeAfter(one, other)).toEqual(sizeAfter(other))
    expect(sizeAfter(other, one)).toEqual(sizeAfter(one))
  })

  test('follows an aspect ratio or a height set later, and forgets it again', () => {
    expect(sizeAfter(one, { aspectRatio: 10 })).toEqual({ width: 600, height: 60 })
    expect(sizeAfter(one, { height: 77 })).toEqual({ width: 600, height: 77 })
    expect(sizeAfter(one, { aspectRatio: 10 }, { aspectRatio: undefined })).toEqual(sizeAfter(one))
  })

  test('is the same on the server as in the browser', () => {
    for (const config of [one, other]) {
      expect(resolveSize({ width: 600, ...config })).toEqual(sizeAfter(config))
    }
  })

  test('takes sizes nothing can be drawn with as not set', () => {
    for (const junk of [{ height: Number.NaN }, { aspectRatio: -1 }, { aspectRatio: 0 }]) {
      expect(sizeAfter({ ...one, ...junk })).toEqual(sizeAfter(one))
    }
  })

  test('is not written into the config', () => {
    const config: ChartConfig = chartOf(one).config
    expect(config.height).toBeUndefined()
    expect(config.aspectRatio).toBeUndefined()
  })
})

test('bars added to a bullet chart get room', () => {
  const chart = chartOf({ type: types.bullet, data: slices(1) })
  expect(chart.size.height).toBe(16)
  chart.setData(slices(5) as never)
  flush()
  expect(chart.size.height).toBe(128)
})

test('a legend inside the height takes nothing from a height nobody set', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(10)
  const config = { type: types['percentage-bar'], data: slices(3) }
  const legend = { withinHeight: true }
  expect(chartOf({ ...config, legend }).size.height).toBe(16)
  expect(chartOf({ ...config, legend, height: 40 }).size.height).toBe(30)
})
