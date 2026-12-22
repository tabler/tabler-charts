import { describe, expect, test } from 'vitest'
import { buildChart, type ChartConfig, chartToString } from '../chart.ts'
import { chartInteraction, findByClass, tableOf } from '../test-utils.ts'
import { type HistogramOptions, histogram } from './histogram.ts'

const size = { width: 400, height: 200 }
const base: ChartConfig<HistogramOptions> = {
  type: histogram,
  id: 'h',
  locale: 'en-US',
  // 0–10: 2, 10–20: 3, 20–30: 1, 30–40: 0, 40–50: 2
  data: [3, 8, 10, 14, 19, 25, 41, 50],
  bins: 5,
}

const render = (config: Partial<ChartConfig<HistogramOptions>> = {}) =>
  buildChart({ ...base, ...config }, size, 'h')

/** The bins and their counts, as the data table gives them. */
const counts = (config: Partial<ChartConfig<HistogramOptions>> = {}) =>
  (tableOf({ ...base, ...config })?.rows ?? []).map((row) => [row[0], Number(row[1])])

/** The left edge, the right edge and the height of a bar, from its path. */
const box = (d: unknown) => {
  // (Without the radii and flags of the arcs at the top.)
  const points =
    String(d)
      .replace(/A[\d.]+,[\d.]+,0,0,[01],/g, 'L')
      .match(/-?[\d.]+,-?[\d.]+/g) ?? []
  const xs = points.map((p) => Number(p.split(',')[0]))
  const ys = points.map((p) => Number(p.split(',')[1]))
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  }
}

describe('histogram', () => {
  test('sorts the values into bins on round edges', () => {
    expect(counts()).toEqual([
      ['0–10', 2],
      ['10–20', 3],
      ['20–30', 1],
      ['30–40', 0],
      ['40–50', 2],
    ])
  })

  test('draws one bar per bin, as tall as its count', () => {
    const node = render()
    expect(node.attrs.class).toBe('tc-chart tc-chart-histogram')
    const bars = findByClass(node, 'tc-histogram-bar')
    expect(bars.map((bar) => bar.key)).toEqual([0, 10, 20, 30, 40])
    const [a, b, c, d, e] = bars.map((bar) => box(bar.attrs.d)) as [
      ReturnType<typeof box>,
      ReturnType<typeof box>,
      ReturnType<typeof box>,
      ReturnType<typeof box>,
      ReturnType<typeof box>,
    ]
    expect(b.height).toBeGreaterThan(a.height)
    expect(a.height).toBeCloseTo(e.height, 1)
    expect(a.height).toBeCloseTo(c.height * 2, 0)
    expect(d.height).toBe(0)
  })

  test('the bars stand side by side, a gap apart', () => {
    const edges = (gap: number) =>
      findByClass(render({ gap }), 'tc-histogram-bar').map((bar) => box(bar.attrs.d))
    const close = edges(0)
    expect((close[1]?.left ?? 0) - (close[0]?.right ?? 0)).toBeCloseTo(0, 1)
    const apart = edges(6)
    expect((apart[1]?.left ?? 0) - (apart[0]?.right ?? 0)).toBeCloseTo(6, 1)
  })

  test('the number of bins follows the number of values by default', () => {
    // Sturges: 64 values make 7 bins; the edges are rounded, so about that many.
    const values = Array.from({ length: 64 }, (_, i) => i)
    const rows = counts({ data: values, bins: undefined })
    expect(rows.length).toBeGreaterThanOrEqual(5)
    expect(rows.length).toBeLessThanOrEqual(10)
    expect(rows.reduce((sum, row) => sum + (row[1] as number), 0)).toBe(64)
  })

  test('takes the edges themselves, and leaves out values outside them', () => {
    expect(counts({ data: [5, 17, 18, 30, 64, 65, 99, 100, 140], bins: [100, 0, 18, 65] })).toEqual(
      [
        ['0–18', 2],
        ['18–65', 3],
        ['65–100', 3],
      ],
    )
  })

  test('takes bins that are already counted', () => {
    const data = [
      { from: 20, to: 30, value: 7 },
      { from: 0, to: 20, value: 4 },
      { from: 30, to: 30, value: 9 },
    ]
    expect(counts({ data })).toEqual([
      ['0–20', 4],
      ['20–30', 7],
    ])
  })

  test('one value, or many of the same, makes one bin', () => {
    expect(counts({ data: [7, 7, 7] })).toEqual([['7–8', 3]])
  })

  test('no values, no bars', () => {
    expect(findByClass(render({ data: [] }), 'tc-histogram-bar')).toEqual([])
    expect(() => chartToString({ ...base, data: [] }, size)).not.toThrow()
  })

  test('writes the edges with the format, and names the count', () => {
    const config = { format: { style: 'unit', unit: 'second' } as const, name: 'Requests' }
    const table = tableOf({ ...base, ...config })
    expect(table?.columns[1]).toBe('Requests')
    expect(table?.rows[0]?.[0]).toBe('0 sec–10 sec')
  })

  test('the tooltip reads the bin and its count', () => {
    const hit = chartInteraction(base, size, 'h').hitIndex(1, 0)
    expect(hit?.label).toBe('10–20')
    expect(hit?.items.map((item) => [item.name, item.value])).toEqual([['Count', 3]])
  })

  test('horizontal: the bins run up the y axis and the bars grow sideways', () => {
    const bars = findByClass(render({ orientation: 'horizontal' }), 'tc-histogram-bar')
    // The lowest bin is the lowest bar.
    expect(bars.map((bar) => bar.key)).toEqual([40, 30, 20, 10, 0])
    const tops = bars.map((bar) => Number(String(bar.attrs.d).match(/^M[-\d.]+,([-\d.]+)/)?.[1]))
    expect([...tops].sort((a, b) => a - b)).toEqual(tops)
    const widths = bars.map((bar) => box(bar.attrs.d)).map((b) => b.right - b.left)
    // 40–50: 2, 30–40: 0, 20–30: 1, 10–20: 3, 0–10: 2
    expect(widths[1]).toBe(0)
    expect(widths[3]).toBeGreaterThan(widths[0] as number)
    expect(widths[0]).toBeCloseTo((widths[2] as number) * 2, 0)
    // The table still reads from the lowest bin up.
    expect(counts({ orientation: 'horizontal' })[0]).toEqual(['0–10', 2])
  })

  const pyramid = {
    orientation: 'horizontal' as const,
    data: [
      {
        name: 'Women',
        values: [
          { from: 0, to: 20, value: 30 },
          { from: 20, to: 40, value: 50 },
        ],
      },
      {
        name: 'Men',
        color: 'teal',
        values: [
          { from: 0, to: 20, value: 40 },
          { from: 20, to: 40, value: 20 },
        ],
      },
    ],
  }

  test('two groups stand back to back around a shared axis', () => {
    const node = render(pyramid)
    const groups = findByClass(node, 'tc-series')
    expect(groups.map((group) => group.attrs['data-series'])).toEqual(['Women', 'Men'])
    expect(groups.map((group) => group.attrs.class)).toEqual([
      'tc-series tc-series-1',
      'tc-series tc-series-2',
    ])
    const [women, men] = groups.map((group) =>
      findByClass(group, 'tc-histogram-bar').map((bar) => box(bar.attrs.d)),
    ) as [ReturnType<typeof box>[], ReturnType<typeof box>[]]
    // Every bar of the first group ends where every bar of the second one starts.
    const axis = women[0]?.right
    expect(women.every((bar) => bar.right === axis)).toBe(true)
    expect(men.every((bar) => bar.left === axis)).toBe(true)
    // Both sides are on one scale: 50 women are longer than 40 men.
    const length = (bar: ReturnType<typeof box> | undefined) => (bar ? bar.right - bar.left : 0)
    expect(length(women[0])).toBeCloseTo(length(men[1]) * 1.25, 0)
    // The axis is in the middle whichever side is longer.
    const svg = chartToString({ ...base, ...pyramid }, size)
    expect(svg).not.toContain('>-')
    expect(svg).not.toContain('>−')
  })

  test('groups make the legend, the tooltip and the table', () => {
    const config = { ...base, ...pyramid }
    expect(histogram.legend?.(config)?.map((item) => [item.name, item.color])).toEqual([
      ['Women', undefined],
      ['Men', 'teal'],
    ])
    const hit = chartInteraction(config, size, 'h').hitIndex(0, 0)
    expect(hit?.label).toBe('20–40')
    expect(hit?.items.map((item) => [item.name, item.value])).toEqual([
      ['Women', 50],
      ['Men', 20],
    ])
    expect(tableOf(config)?.columns).toEqual(['', 'Women', 'Men'])
    expect(tableOf(config)?.rows).toEqual([
      ['0–20', '30', '40'],
      ['20–40', '50', '20'],
    ])
  })

  test('groups of values share the bins', () => {
    const data = [
      { name: 'A', values: [1, 2, 3, 12] },
      { name: 'B', values: [18, 19, 7] },
    ]
    expect(tableOf({ ...base, data, bins: 2 })?.rows).toEqual([
      ['0–10', '3', '1'],
      ['10–20', '1', '2'],
    ])
  })

  test('a hidden group is not drawn, and the other one keeps its side', () => {
    const data = [{ ...pyramid.data[0], hidden: true }, pyramid.data[1]]
    const node = render({ ...pyramid, data } as Partial<ChartConfig<HistogramOptions>>)
    expect(findByClass(node, 'tc-series').map((group) => group.attrs['data-series'])).toEqual([
      'Men',
    ])
  })

  test('junk in the data and the options is left out', () => {
    const data = [1, 'x', null, Number.NaN, 2, Infinity, 9] as unknown as number[]
    const rows = counts({ data, bins: 'many' as unknown as number, gap: Number.NaN })
    expect(rows.reduce((sum, row) => sum + (row[1] as number), 0)).toBe(3)
    expect(chartToString({ ...base, data, gap: Number.NaN }, size)).not.toContain('NaN')
  })
})
