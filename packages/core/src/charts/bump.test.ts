import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import { type BumpOptions, bump } from './bump.ts'

const size = { width: 400, height: 200 }
const base: ChartConfig<BumpOptions> = {
  type: bump,
  id: 'b',
  locale: 'en-US',
  data: {
    labels: ['Q1', 'Q2', 'Q3'],
    series: [
      { name: 'Atlas', values: [10, 30, 30] },
      { name: 'Beacon', values: [20, 20, 40] },
      { name: 'Cairn', values: [5, 10, 50] },
    ],
  },
}

type Config = Partial<ChartConfig<BumpOptions>>
const render = (config: Config = {}) => buildChart({ ...base, ...config }, size, 'b')
/** The ranks of each series, as the data table gives them. */
const cells = (config: Config = {}) => tableOf({ ...base, ...config })?.rows ?? []
const ranks = (config: Config = {}) =>
  cells(config).map((row) => row.slice(1).map((cell) => Number.parseInt(String(cell), 10)))
const withSeries = (...values: (number | null)[][]): Config => ({
  data: {
    labels: ['Q1', 'Q2', 'Q3'],
    series: values.map((v, i) => ({ name: 'ABCDEF'[i] as string, values: v })),
  },
})

describe('bump', () => {
  test('ranks the series at each label, the highest value first', () => {
    expect(ranks()).toEqual([
      [2, 1, 3],
      [1, 2, 3],
      [3, 2, 1],
    ])
  })

  test('ascending ranks the lowest value first', () => {
    expect(ranks({ ascending: true })).toEqual([
      [2, 3, 1],
      [3, 2, 1],
      [1, 2, 3],
    ])
  })

  test('equal values rank in the order of the series', () => {
    expect(ranks(withSeries([5, 5, 5], [5, 5, 5], [9, 5, 1]))).toEqual([
      [2, 3, 1],
      [1, 2, 3],
      [1, 2, 3],
    ])
  })

  test('a missing value has no rank, and the others close up', () => {
    const rows = cells(withSeries([9, null, 9], [5, 5, 5]))
    expect(rows[1]).toEqual(['Q2', '–', '1 (5)'])
  })

  test('the first rank is at the top, and the axis has one tick per rank', () => {
    const svg = chartToString({ ...base, x: { show: false } }, size)
    expect([...svg.matchAll(/<text[^>]*>(\d+)<\/text>/g)].map((m) => m[1])).toEqual(['3', '2', '1'])
    const items = chartInteraction(base, size).hitIndex(0)?.items ?? []
    const ys = items.map((item) => item.y as number)
    expect(ys).toEqual([...ys].sort((a, b) => a - b))
  })

  test.each([1, 2, 3, 5, 12, 40])('ranks of %i series are whole numbers', (n) => {
    const config = withSeries(...Array.from({ length: n }, (_, i) => [i, i, i]))
    const svg = chartToString({ ...base, ...config, x: { show: false }, endLabels: false }, size)
    const ticks = [...svg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((m) => m[1])
    expect(ticks).toContain('1')
    expect(ticks).toContain(`${n}`)
    expect(ticks.every((tick) => /^\d+$/.test(tick as string))).toBe(true)
  })

  test('lines are level at every point', () => {
    for (const line of findByClass(render(), 'tc-line')) {
      const numbers = String(line.attrs.d)
        .match(/-?[\d.]+/g)
        ?.map(Number) as number[]
      let y = numbers[1]
      for (let i = 2; i < numbers.length; i += 6) {
        expect(numbers[i + 1]).toBe(y)
        expect(numbers[i + 3]).toBe(numbers[i + 5])
        y = numbers[i + 5]
      }
    }
  })

  test('a line breaks at a gap', () => {
    const [line] = findByClass(render(withSeries([9, null, 9], [5, 5, 5])), 'tc-line')
    expect(String(line?.attrs.d)).toMatch(/^M[\d.,]+ZM[\d.,]+Z$/)
  })

  test('dots on every rank, the last one or none', () => {
    expect(findByClass(render(), 'tc-point')).toHaveLength(9)
    expect(findByClass(render({ points: 'last' }), 'tc-point')).toHaveLength(3)
    expect(findByClass(render({ points: 'none' }), 'tc-point')).toHaveLength(0)
  })

  test('names stand at the ends of the lines, in place of the legend', () => {
    expect(findByClass(render(), 'tc-end-label')).toHaveLength(3)
    expect(bump.legend?.(base)).toEqual([])
    expect(findByClass(render({ endLabels: false }), 'tc-end-label')).toHaveLength(0)
    expect(bump.legend?.({ ...base, endLabels: false }).map((item) => item.name)).toEqual([
      'Atlas',
      'Beacon',
      'Cairn',
    ])
  })

  test('a line that stops early is named where it stops', () => {
    const node = render(withSeries([9, 9, null], [5, 5, 5]))
    expect(findByClass(node, 'tc-end-label')).toHaveLength(1)
    const names = findByClass(node, 'tc-bump-name')
    expect(names).toHaveLength(1)
    const x = Number(String(names[0]?.attrs.style).match(/translate\(([\d.]+)px/)?.[1])
    const hit = chartInteraction({ ...base, ...withSeries([9, 9, null], [5, 5, 5]) }, size)
    expect(x).toBeGreaterThan(hit.hitIndex(1)?.x as number)
    expect(x).toBeLessThan(hit.hitIndex(2)?.x as number)
  })

  test('the tooltip reads ranks with their values, the first rank first', () => {
    const hit = chartInteraction({ ...base, format: (v) => `${v} ms` }, size).hitIndex(2)
    expect(hit?.items.map((item) => [item.name, item.text, item.value])).toEqual([
      ['Cairn', '1 (50 ms)', 50],
      ['Beacon', '2 (40 ms)', 40],
      ['Atlas', '3 (30 ms)', 30],
    ])
  })

  test('the pointer picks the line nearest to it', () => {
    const interaction = chartInteraction(base, size)
    const hit = interaction.hitIndex(0)
    for (const item of hit?.items ?? []) {
      expect(interaction.hitTest(item.x, item.y as number)?.seriesIndex).toBe(item.seriesIndex)
    }
  })

  test('a hidden series keeps its rank', () => {
    const [atlas, ...rest] = base.data.series
    const config = {
      data: { ...base.data, series: [{ ...atlas, hidden: true } as never, ...rest] },
    }
    expect(findByClass(render(config), 'tc-line')).toHaveLength(2)
    expect(cells(config)[0]).toEqual(['Q1', '1 (20)', '3 (5)'])
  })

  test('draws without data', () => {
    for (const series of [[], [{ name: 'A', values: [] }]])
      expect(chartToString({ ...base, data: { series } }, size)).not.toMatch(/NaN|undefined/)
  })
})
