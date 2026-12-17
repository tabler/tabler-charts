/** The chart types that shade marks by value read `colors`, `mid`, `min` and `max` the same way. */
import { describe, expect, test } from 'vitest'
import { type ChartConfig, chartToString } from '../chart.ts'
import { calendar, heatmap, map, treemap } from '../index.ts'

const size = { width: 400, height: 240 }
const world = {
  width: 100,
  height: 50,
  regions: Object.fromEntries(
    ['A', 'B', 'C', 'D', 'E'].map((code, i) => [
      code,
      { name: code, path: `M${i * 20} 0l18 0 0 50-18 0z` },
    ]),
  ),
}

/** A chart of each type over five values, one mark per value. */
const charts = {
  heatmap: (values: number[]) => ({
    type: heatmap,
    data: { labels: values.map(String), series: [{ name: 'S', values }] },
  }),
  calendar: (values: number[]) => ({
    type: calendar,
    data: values.map((value, i) => ({ date: `2026-01-0${5 + i}`, value })),
    // Steps fine enough for the values below.
    levels: 40,
    scale: false,
  }),
  map: (values: number[]) => ({
    type: map,
    map: world,
    data: Object.fromEntries(values.map((value, i) => ['ABCDE'[i], value])),
    scale: false,
  }),
  treemap: (values: number[]) => ({
    type: treemap,
    data: values.map((value, i) => ({ name: 'ABCDE'[i], value })),
    colorBy: 'value',
  }),
}
type Name = keyof typeof charts

/** The colors (or shares of the one hue) of the marks, in the order they are drawn. */
const fills = (name: Name, values: number[], options: object): (string | undefined)[] => {
  const config = { locale: 'en-US', ...charts[name](values), ...options }
  const svg = chartToString(config as unknown as ChartConfig<object>, size)
  return [...svg.matchAll(/(--tc-cell-fill|--tc-heat):([^;"]*)/g)].map(([, , fill]) => fill)
}

const low = 'var(--tc-color-1)'
const middle = 'var(--tc-grid-color)'
const high = 'var(--tc-color-8)'
const mix = (to: string, share: number, from: string) =>
  `color-mix(in oklab,${to} ${share}%,${from})`

describe.each(['heatmap', 'calendar', 'map'] as const)('%s', (name) => {
  const signed = [-10, -5, 0, 5, 20]

  test('diverging: two hues around zero, the ends equally far from it', () => {
    expect(fills(name, signed, { colors: 'diverging' })).toEqual([
      mix(middle, 50, low),
      mix(middle, 75, low),
      middle,
      mix(high, 25, middle),
      high,
    ])
  })

  test('diverging: mid, min and max move its middle and its ends', () => {
    const colors = 'diverging'
    expect(fills(name, signed, { colors, min: -10 })[0]).toBe(low)
    expect(fills(name, signed, { colors, max: 10 })[0]).toBe(low)
    expect(fills(name, signed, { colors, mid: 5 })[3]).toBe(middle)
  })
})

describe.each(['heatmap', 'calendar', 'map', 'treemap'] as const)('%s', (name) => {
  const values = [20, 15, 10, 5, 0]
  const colors = ['red', 'grey', 'green']

  test('colors run from min to max, with mid on the middle one', () => {
    const drawn = fills(name, values, { colors, mid: 5 })
    expect(drawn[0]).toBe('green')
    expect(drawn[3]).toBe('grey')
  })

  test('what is no color, and numbers that are none, are left out', () => {
    const two = fills(name, values, { colors: ['red', 'green'] })
    expect(two).toContain('green')
    expect(fills(name, values, { colors: ['red', null, '', 7, 'green'] })).toEqual(two)
    const plain = fills(name, values, {})
    for (const junk of [{ colors: 'red' }, { colors: ['red'] }, { colors: [null, 'red'] }]) {
      expect(fills(name, values, junk)).toEqual(plain)
    }
    expect(fills(name, values, { min: null, max: '10', mid: Number.NaN })).toEqual(plain)
    expect(fills(name, values, { colors, mid: null })).toEqual(fills(name, values, { colors }))
  })
})

test('treemap: sizes have no sign, so diverging is not for them', () => {
  const values = [20, 15, 10, 5]
  expect(fills('treemap', values, { colors: 'diverging' })).toEqual(fills('treemap', values, {}))
})

test('heatmap: a diverging scale has no legend, and ranges win over it', () => {
  const config = { ...charts.heatmap([1, 2]), colors: 'diverging', colorBy: 'series' } as const
  expect(heatmap.legend?.(config as never)).toEqual([])
  const ranges = [{ color: 'teal' }]
  expect(fills('heatmap', [1, 2], { colors: 'diverging', ranges })).toEqual(['teal', 'teal'])
})
